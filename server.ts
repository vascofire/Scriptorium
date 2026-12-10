import fs from 'fs';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import express from 'express';
import type { Request, Response } from 'express';
import { GoogleGenAI, ThinkingLevel } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

type AiAction = 'clarity' | 'reverse-outline' | 'jury-questions' | 'argument-check';

interface AiSuggestBody {
  action?: AiAction;
  text?: string;
  title?: string;
  modeLabel?: string;
  objective?: string;
  locale?: 'pt' | 'en';
}

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function buildAiPrompt(body: AiSuggestBody): { system: string; user: string } {
  const isEn = body.locale === 'en';
  const action: AiAction = body.action || 'clarity';
  const title = (body.title || '').trim() || (isEn ? 'Untitled document' : 'Documento sem título');
  const modeLabel = (body.modeLabel || '').trim() || 'Artigo Académico';
  const objective = (body.objective || '').trim();
  const excerpt = (body.text || '').trim().slice(0, 12000);

  const system = isEn
    ? [
        'You are a careful academic writing advisor assisting a human author.',
        'STRICT RULES:',
        '1. NEVER invent, fabricate, or propose bibliographic references, authors, years, URLs, or DOIs.',
        '2. NEVER silently rewrite the whole text; give clear, structured diagnostic points and concise improvement suggestions.',
        '3. Reply in clear English with short headings and bullet points.',
      ].join('\n')
    : [
        'És um consultor rigoroso de redação académica a apoiar um autor humano.',
        'REGRAS ESTRITAS:',
        '1. NUNCA inventes, fabriques ou sugiras referências bibliográficas, autores, anos, URLs ou DOIs.',
        '2. NUNCA reescrevas o texto inteiro sem pedido; apresenta diagnóstico claro, objetivo e sugestões pontuais de melhoria.',
        '3. Responde em português claro, com tópicos curtos e acionáveis.',
      ].join('\n');

  const taskPrompts: Record<AiAction, string> = isEn
    ? {
        clarity:
          'Analyze the excerpt below for academic clarity, cohesion, nominal style, epistemic hedging, and sentence flow. List top 4 actionable refinements.',
        'reverse-outline':
          'Perform a Reverse Outline of the text below: summarize each section/paragraph function in 1 short line, detect jumps or missing transitions, and suggest structural improvements.',
        'jury-questions':
          'Generate 5 realistic defense/jury or peer-review questions strictly grounded in the argument and method shown below, plus brief defense tips (no invented citations).',
        'argument-check':
          'Evaluate the excerpt using Toulmin elements (Claim, Grounds, Warrant, Qualifier/Rebuttal). Point out unsupported claims or logical gaps.',
      }
    : {
        clarity:
          'Analisa o excerto abaixo quanto à clareza académica, coesão, modalizadores epistémicos (hedging), concisão e fluidez. Lista até 4 melhorias concretas.',
        'reverse-outline':
          'Faz um Reverse Outline (esquema reverso) do texto abaixo: resume numa linha a função de cada bloco/parágrafo, assinala saltos lógicos e recomenda ajustes estruturais.',
        'jury-questions':
          'Formula 5 perguntas realistas de banca/arguição ou revisão por pares baseadas estritamente no texto abaixo, com breves pistas de defesa (sem inventar citações).',
        'argument-check':
          'Avalia a solidez argumentativa segundo o modelo de Toulmin (Alegação, Evidência, Garantia, Ressalva/Refutação), identificando afirmações sem lastro no texto.',
      };

  const user = [
    `Documento: ${title}`,
    `Género/Modo: ${modeLabel}`,
    objective ? `Objetivo declarado na Bússola: ${objective}` : '',
    '',
    `Tarefa: ${taskPrompts[action]}`,
    '',
    '--- EXCERTO DO AUTOR ---',
    excerpt || (isEn ? '(Empty text)' : '(Texto vazio)'),
  ]
    .filter(Boolean)
    .join('\n');

  return { system, user };
}

async function startServer() {
  const app = express();
  const httpServer = http.createServer(app);
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true });
  });

  app.get('/api/ai/status', (_req: Request, res: Response) => {
    const available = Boolean(process.env.GEMINI_API_KEY?.trim());
    res.json({
      available,
      model: 'gemini-4-hydrogen',
    });
  });

  app.post('/api/ai/suggest', async (req: Request, res: Response) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: 'unavailable',
        message:
          'Chave Gemini não configurada no servidor. O editor e todas as análises locais funcionam 100% offline.',
      });
      return;
    }

    const body = (req.body || {}) as AiSuggestBody;
    if (!body.text || !body.text.trim()) {
      res.status(400).json({
        error: 'empty-text',
        message: 'Escreva ou selecione algum texto no documento antes de pedir uma análise.',
      });
      return;
    }

    try {
      const { system, user } = buildAiPrompt(body);
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: user,
        config: {
          systemInstruction: system,
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          temperature: 0.35,
        },
      });

      res.json({
        suggestion: response.text || '',
        action: body.action || 'clarity',
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Erro ao contactar o serviço de IA.';
      res.status(502).json({
        error: 'ai-error',
        message: msg,
      });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const hmrDisabled = process.env.DISABLE_HMR === 'true';
    const { createServer } = await import('vite');
    const vite = await createServer({
      server: {
        middlewareMode: true,
        ws: hmrDisabled ? false : { server: httpServer },
        ...(hmrDisabled ? { hmr: false } : {}),
      },
      appType: 'spa',
    });

    if (hmrDisabled) {
      app.get('/@vite/client', async (_req: Request, res: Response, next) => {
        try {
          const result = await vite.transformRequest('/@vite/client');
          if (!result?.code) {
            next();
            return;
          }
          const noopTransport =
            'const transport = normalizeModuleRunnerTransport({ async connect() {}, async disconnect() {}, send() {} });';
          const patched = result.code.replace(
            /const transport = normalizeModuleRunnerTransport\(\(\(\) => \{[\s\S]*?\}\)\(\)\);/,
            noopTransport
          );
          const finalCode =
            patched !== result.code
              ? patched
              : result.code.replace(
                  /transport\.connect\(createHMRHandler\(handleMessage\)\);/,
                  '/* HMR disabled (DISABLE_HMR=true): WebSocket transport skipped */'
                );
          res
            .status(200)
            .set({
              'Content-Type': 'text/javascript; charset=utf-8',
              'Cache-Control': 'no-cache',
            })
            .send(finalCode);
        } catch {
          next();
        }
      });
    }

    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('/{*splat}', (_req: Request, res: Response) => {
      const indexFile = path.join(distPath, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build not found. Run npm run build first.');
      }
    });
  }

  const port = Number(process.env.PORT) || 3000;
  httpServer.listen(port, '0.0.0.0', () => {
    console.log(`Scriptorium server running on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start Scriptorium server:', err);
  process.exit(1);
});
