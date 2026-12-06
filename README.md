# Scriptorium

Editor de escrita académica, local e *offline primeiro*: estrutura em H1–H6, modos de trabalho
(Web, Artigo, Monografia, Dissertação, Tese, Projeto), perfis de formatação (APA 7, APA 6, ABNT, NP ISO 690),
citações e bibliografia, equações, gráficos, assistente de escrita com bússola do projeto e exportação DOCX.

## Arrancar

Requer Node.js 20.19 ou superior.

```bash
npm install
npm run dev        # http://localhost:3000
```

| Comando | O que faz |
| --- | --- |
| `npm run dev` | servidor de desenvolvimento (porta 3000) |
| `npm run build` | build de produção em `dist/` |
| `npm run preview` | serve o build de produção |
| `npm run lint` | verificação de tipos (`tsc --noEmit`) |
| `npm test` | testes unitários (`tsx --test`) |

## Estrutura

- `src/components/` interface; `src/components/assistant/` painéis do assistente (bússola, Ao Vivo, citações, banca).
- `src/data/academicCatalog.ts` catálogo declarativo: modos, metodologias, perfis, estilos e fontes (`SOURCE_REFS`).
- `src/utils/` motores sem interface: `academicEngine`, `citations`, `docxExport`, `chartSvg`, `mathSvg`, `orthography`.
- `docs/plano/` plano de evolução; `docs/ESTADO.md` estado face ao plano; `docs/fontes/` textos-fonte (não vão no build).

## Regra de rigor: nada sem fonte

Todo o conteúdo normativo ou metodológico (norma, perfil, modelo, checklist) tem um `sourceRef`.
Só se marca `status: 'verificado'` (com `verifiedDate`) quando a fonte original foi realmente consultada;
tudo o resto fica `a_confirmar` e a interface mostra o selo «a confirmar». Um teste impede `verificado` sem data.

## Notas

- O DOCX é gerado no navegador (biblioteca `docx`), sem servidor nem Pandoc.
- O MathJax e o exportador DOCX carregam sob demanda, para o arranque ser leve.
- As fontes tipográficas vêm do Google Fonts; sem rede a aplicação usa as fontes do sistema.
