import dns from 'dns/promises';
import fs from 'fs';
import http from 'http';
import net from 'net';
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

const MAX_BIB_FEED_BYTES = 2 * 1024 * 1024;
const BIB_FETCH_TIMEOUT_MS = 10_000;

function isBlockedIpv4(ip: string): boolean {
  const parts = ip.split('.').map((n) => Number(n));
  if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) {
    return true;
  }
  const [a, b, c] = parts;
  if (a === 0) return true; // 0.0.0.0/8
  if (a === 10) return true; // 10.0.0.0/8 private
  if (a === 100 && b >= 64 && b <= 127) return true; // 100.64.0.0/10 CGNAT
  if (a === 127) return true; // 127.0.0.0/8 loopback
  if (a === 169 && b === 254) return true; // 169.254.0.0/16 link-local & metadata
  if (a === 172 && b >= 16 && b <= 31) return true; // 172.16.0.0/12 private
  if (a === 192 && b === 0 && c === 0) return true; // 192.0.0.0/24 IETF protocol
  if (a === 192 && b === 0 && c === 2) return true; // TEST-NET-1
  if (a === 192 && b === 168) return true; // 192.168.0.0/16 private
  if (a === 198 && (b === 18 || b === 19)) return true; // benchmarking
  if (a === 198 && b === 51 && c === 100) return true; // TEST-NET-2
  if (a === 203 && b === 0 && c === 113) return true; // TEST-NET-3
  if (a >= 224) return true; // multicast & reserved
  return false;
}

function isBlockedIpAddress(rawIp: string): boolean {
  const cleaned = rawIp.trim().split('%')[0].toLowerCase();
  const kind = net.isIP(cleaned);
  if (kind === 4) {
    return isBlockedIpv4(cleaned);
  }
  if (kind === 6) {
    if (cleaned === '::' || cleaned === '::1') return true;
    const mappedDotted = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/.exec(cleaned);
    if (mappedDotted) return isBlockedIpv4(mappedDotted[1]);
    const mappedHex = /^::ffff:([0-9a-f]{1,4}):([0-9a-f]{1,4})$/.exec(cleaned);
    if (mappedHex) {
      const hi = parseInt(mappedHex[1], 16);
      const lo = parseInt(mappedHex[2], 16);
      const v4 = `${(hi >> 8) & 0xff}.${hi & 0xff}.${(lo >> 8) & 0xff}.${lo & 0xff}`;
      return isBlockedIpv4(v4);
    }
    if (cleaned.startsWith('fc') || cleaned.startsWith('fd')) return true; // ULA fc00::/7
    if (/^fe[89ab]/.test(cleaned)) return true; // link-local fe80::/10
    if (cleaned.startsWith('ff')) return true; // multicast ff00::/8
    if (cleaned.startsWith('100::')) return true; // discard-only
    return false;
  }
  return true;
}

async function assertSafePublicHttpsUrl(rawUrl: string): Promise<URL> {
  const trimmed = (rawUrl || '').trim();
  if (!trimmed || trimmed.length > 2048) {
    throw new Error('URL inválido ou demasiado longo.');
  }
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new Error('Formato de URL inválido.');
  }
  if (parsed.protocol !== 'https:') {
    throw new Error('Apenas ligações HTTPS públicas são permitidas.');
  }
  if (parsed.username || parsed.password) {
    throw new Error('URLs com credenciais incorporadas não são permitidos.');
  }
  if (parsed.port && parsed.port !== '443') {
    throw new Error('Apenas a porta HTTPS padrão (443) é permitida.');
  }

  const hostname = parsed.hostname.replace(/^\[|\]$/g, '').toLowerCase();
  if (
    !hostname ||
    hostname === 'localhost' ||
    hostname.endsWith('.localhost') ||
    hostname.endsWith('.local') ||
    hostname.endsWith('.internal')
  ) {
    throw new Error('Anfitrião local ou interno bloqueado.');
  }

  if (net.isIP(hostname) !== 0) {
    if (isBlockedIpAddress(hostname)) {
      throw new Error('Endereço IP privado ou reservado bloqueado.');
    }
    return parsed;
  }

  let records: Array<{ address: string; family: number }>;
  try {
    records = await dns.lookup(hostname, { all: true, verbatim: true });
  } catch {
    throw new Error('Não foi possível resolver o domínio remoto.');
  }
  if (!records || records.length === 0) {
    throw new Error('Domínio remoto sem registo DNS válido.');
  }
  for (const rec of records) {
    if (isBlockedIpAddress(rec.address)) {
      throw new Error('Domínio aponta para rede privada ou reservada.');
    }
  }
  return parsed;
}

async function fetchSafeExternalText(
  initialUrl: string,
  extraHeaders: Record<string, string> = {}
): Promise<{ text: string; contentType: string; finalUrl: string }> {
  let currentUrl = (await assertSafePublicHttpsUrl(initialUrl)).toString();
  let res: globalThis.Response | null = null;

  for (let hop = 0; hop < 3; hop += 1) {
    res = await fetch(currentUrl, {
      method: 'GET',
      redirect: 'manual',
      signal: AbortSignal.timeout(BIB_FETCH_TIMEOUT_MS),
      headers: {
        Accept: 'application/json, application/x-bibtex, application/x-research-info-systems, text/plain, */*',
        'User-Agent': 'Scriptorium-Academic-Reader/1.0',
        ...extraHeaders,
      },
    });

    if (res.status >= 300 && res.status < 400) {
      const location = res.headers.get('location');
      if (!location) {
        throw new Error('Redirecionamento externo sem destino.');
      }
      const nextUrl = new URL(location, currentUrl).toString();
      currentUrl = (await assertSafePublicHttpsUrl(nextUrl)).toString();
      continue;
    }
    break;
  }

  if (!res || !res.ok) {
    throw new Error(`Serviço remoto respondeu com HTTP ${res?.status ?? 502}.`);
  }

  const declaredLen = Number(res.headers.get('content-length') || '0');
  if (Number.isFinite(declaredLen) && declaredLen > MAX_BIB_FEED_BYTES) {
    throw new Error('Ficheiro remoto excede o limite de 2 MB.');
  }

  const reader = res.body?.getReader();
  let bytesRead = 0;
  const chunks: Uint8Array[] = [];
  if (reader) {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value) {
        bytesRead += value.byteLength;
        if (bytesRead > MAX_BIB_FEED_BYTES) {
          await reader.cancel();
          throw new Error('Resposta remota excede o limite máximo de 2 MB.');
        }
        chunks.push(value);
      }
    }
  } else {
    const ab = await res.arrayBuffer();
    if (ab.byteLength > MAX_BIB_FEED_BYTES) {
      throw new Error('Resposta remota excede o limite máximo de 2 MB.');
    }
    chunks.push(new Uint8Array(ab));
  }

  const merged = new Uint8Array(chunks.reduce((sum, c) => sum + c.byteLength, 0));
  let offset = 0;
  for (const c of chunks) {
    merged.set(c, offset);
    offset += c.byteLength;
  }

  return {
    text: new TextDecoder('utf-8').decode(merged),
    contentType: res.headers.get('content-type') || 'text/plain',
    finalUrl: currentUrl,
  };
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

  // Read-only Zotero Web API v3 connector (public libraries or optional server ZOTERO_API_KEY)
  app.get('/api/bib/zotero', async (req: Request, res: Response) => {
    const scope = req.query.scope === 'groups' ? 'groups' : req.query.scope === 'users' ? 'users' : '';
    const id = typeof req.query.id === 'string' ? req.query.id.trim() : '';
    const collection = typeof req.query.collection === 'string' ? req.query.collection.trim() : '';
    const rawLimit = Number(req.query.limit || 40);
    const limit = Number.isFinite(rawLimit) ? Math.max(1, Math.min(100, Math.round(rawLimit))) : 40;

    if (!scope || !/^[a-zA-Z0-9_-]{1,64}$/.test(id)) {
      res.status(400).json({
        error: 'invalid-zotero-params',
        message: 'Indique um identificador Zotero válido (ex.: users/123456 ou groups/789012).',
      });
      return;
    }
    if (collection && !/^[a-zA-Z0-9]{1,32}$/.test(collection)) {
      res.status(400).json({
        error: 'invalid-zotero-collection',
        message: 'Chave de coleção Zotero inválida.',
      });
      return;
    }

    const pathPrefix = collection
      ? `${scope}/${encodeURIComponent(id)}/collections/${encodeURIComponent(collection)}/items/top`
      : `${scope}/${encodeURIComponent(id)}/items/top`;
    const zoteroUrl = `https://api.zotero.org/${pathPrefix}?format=csljson&limit=${limit}`;

    const headers: Record<string, string> = {
      Accept: 'application/json',
      'Zotero-API-Version': '3',
      'User-Agent': 'Scriptorium-Academic-Reader/1.0',
    };
    const apiKey = process.env.ZOTERO_API_KEY?.trim();
    if (apiKey) {
      headers['Zotero-API-Key'] = apiKey;
    }

    try {
      const upstream = await fetch(zoteroUrl, {
        method: 'GET',
        signal: AbortSignal.timeout(BIB_FETCH_TIMEOUT_MS),
        headers,
      });
      if (!upstream.ok) {
        res.status(upstream.status === 404 || upstream.status === 403 ? upstream.status : 502).json({
          error: 'zotero-upstream-error',
          message:
            upstream.status === 403
              ? 'Biblioteca Zotero privada (configure ZOTERO_API_KEY no servidor ou torne a biblioteca pública).'
              : upstream.status === 404
              ? 'Biblioteca ou coleção Zotero não encontrada.'
              : `Zotero respondeu com HTTP ${upstream.status}.`,
        });
        return;
      }
      const payload = (await upstream.json()) as { items?: unknown[] } | unknown[];
      const items = Array.isArray(payload)
        ? payload
        : Array.isArray(payload?.items)
        ? payload.items
        : [];
      res.json({ source: 'zotero', items });
    } catch {
      res.status(502).json({
        error: 'zotero-network-error',
        message: 'Não foi possível contactar api.zotero.org.',
      });
    }
  });

  // Read-only ORCID Public API v3 works connector
  app.get('/api/bib/orcid', async (req: Request, res: Response) => {
    const rawOrcid = typeof req.query.orcid === 'string' ? req.query.orcid.trim().toUpperCase() : '';
    if (!/^\d{4}-\d{4}-\d{4}-\d{3}[\dX]$/.test(rawOrcid)) {
      res.status(400).json({
        error: 'invalid-orcid',
        message: 'ORCID inválido. Utilize o formato 0000-0002-1825-0097.',
      });
      return;
    }

    const orcidUrl = `https://pub.orcid.org/v3.0/${encodeURIComponent(rawOrcid)}/works`;
    try {
      const upstream = await fetch(orcidUrl, {
        method: 'GET',
        signal: AbortSignal.timeout(BIB_FETCH_TIMEOUT_MS),
        headers: {
          Accept: 'application/json',
          'User-Agent': 'Scriptorium-Academic-Reader/1.0',
        },
      });
      if (!upstream.ok) {
        res.status(upstream.status === 404 ? 404 : 502).json({
          error: 'orcid-upstream-error',
          message:
            upstream.status === 404
              ? 'Perfil ORCID não encontrado.'
              : `ORCID respondeu com HTTP ${upstream.status}.`,
        });
        return;
      }
      const data = await upstream.json();
      res.json({ source: 'orcid', orcid: rawOrcid, data });
    } catch {
      res.status(502).json({
        error: 'orcid-network-error',
        message: 'Não foi possível contactar pub.orcid.org.',
      });
    }
  });

  // Read-only HTTPS feed fetcher for CSL-JSON / BibTeX / RIS feeds
  app.post('/api/bib/fetch', async (req: Request, res: Response) => {
    const rawUrl = typeof req.body?.url === 'string' ? req.body.url : '';
    try {
      const result = await fetchSafeExternalText(rawUrl);
      res.json(result);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Falha ao obter feed bibliográfico.';
      const isValidation = /URL|HTTPS|Anfitrião|Endereço|Domínio|credenciais|porta|Formato/i.test(msg);
      res.status(isValidation ? 400 : 502).json({
        error: isValidation ? 'invalid-bib-url' : 'bib-fetch-error',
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
