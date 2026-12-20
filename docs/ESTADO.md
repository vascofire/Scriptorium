# Estado de implementação face ao plano (atualizado em 19 dez 2026)

Legenda: ✔ feito · ◐ parcial · ✗ por fazer.

Saúde técnica: `scriptorium` v3.2.2 · `npm run lint` (`tsc --noEmit`) OK · `npm run build` OK · `npm test` (unitários `node:test`, 197/197) OK · CI em `.github/workflows/ci.yml`.
Rastreabilidade: 59 entradas em `SOURCE_REFS` (59 `verificado`, 0 `a_confirmar`; inclui `JBI_SCOPING_2020` e manuais públicos de Angola UAN FCS/DGAP 2020/2021 e UCAN ISUP JP II 3.ª rev.; `ABNT_6022` e `ABNT_10719` com edições/títulos oficiais confirmados e nota de licença para o texto normativo integral).

## Fase 0 · Fundamentos
- ✔ Pacote `scriptorium`, dependências limpas, runner de testes (`npm test`), CI em `.github/workflows/ci.yml`, `sourceRef` com estados `verificado`/`a_confirmar`.
- ✔ Ficheiros de referência descartados de `docs/fontes/` e `public/assets/aistudio/` (5 ficheiros sem referências no código removidos).
- ✔ Interface bilingue PT/EN ativa via `UiLocaleContext` (pt-PT por defeito, AO90 / pré-AO90).
- ✔ Zero ocorrências de `document.execCommand` em `src/` (substituídas por Clipboard API e métodos ProseMirror).
- ✔ Refatoração modular aplicada: `RightAssistant.tsx` reduzido de **2 533 → 1 673 linhas** (extraídos `BrainstormPanel`, `TwentyQPanel`, `SchemesWorkshopPanel` e `ReviewDiagnosticsBlock`) e `App.tsx` reduzido de **4 087 → 3 492 linhas** (extraídos os hooks `useProjectWorkspaces` e `useCitationsAndNotes`).

## Fase 1 · Editor, Modos, Perfis e Pré-textuais
- ✔ Editor ProseMirror (também no modo Web), citações, notas de rodapé, equações, gráficos científicos, quebras de página e **criação de documentos uniformizada (Opção A)**: o título fica exclusivamente em `meta.title`, `buildAcademicSkeletonHtml` e `App.tsx` `onCreate` já não injetam `<h1>` de título no corpo (secções primárias arrancam diretamente em `<h1>`), e os modos Web/Livre apresentam um campo de título editável acima da folha fora da numeração `H1..H6`.
- ✔ 12 modos de trabalho (incluindo `tese-artigos`, `relatorio-tecnico`, `protocolo-revisao`, `relato-caso` e `resumo-expandido`).
- ✔ 10 perfis institucionais (APA 7 estudante/profissional, APA 6, ABNT 2024/2011, NP ISO 690:2024, Revistas NBR 6022 e Vancouver/ICMJE, **UAN · FCS/DGAP** e **UCAN · ISUP JP II** — Angola) + perfis personalizados em JSON.
- ✔ Pré-textuais: capa com insígnias, **lombada (ABNT NBR 12225)**, folha de rosto/aprovação, **errata**, dedicatória, agradecimentos, epígrafe, resumos, listas de figuras/tabelas, lista automática de abreviaturas e siglas e **lista de símbolos**.
- ✔ Pós-textuais estruturados: referências, **glossário**, **apêndices (`APÊNDICE A, B…`)**, **anexos (`ANEXO A, B…`)** e **índice remissivo** (prévia paginada, DOCX e LaTeX `abnTeX2`/`article`).
- ✔ Projeto multi-ficheiro com exportação e **importação `.ZIP`** (`scriptorium.project.json`, `secoes/*.md`, `figuras/*`, `anexos/*`, `referencias.json`, `fichamento-notas.json`), com gestão das pastas `figuras/` e `anexos/` na aba `Projeto` (limite local 2 MB) e extração automática de imagens inline e pós-textuais estruturados.
- ✔ Impressão frente e verso (margens espelhadas, numeração externa e página ímpar automática em Vista Paginada, Impressão `@page :left/:right`, DOCX `mirrorMargins`/`evenAndOddHeaders`/`oddPage` e LaTeX `twoside,openright` + `\cleardoublepage`).

## Fase 2 · Citações e Bibliografia
- ✔ 10 estilos (APA 7/6, ABNT 2023, NP ISO 690:2024, NP 405, Vancouver, IEEE, Harvard, MLA, Chicago).
- ✔ Importação BibTeX, RIS, CSL-JSON, DOI (Crossref), PubMed, OpenAlex, ISBN (Open Library), Zotero Web API v3 e ORCID Public API v3.
- ✔ Exportação **`.BIB`, `.RIS` e `.JSON` (CSL-JSON)** disponível na UI (`CitationsNotesPanel` e `CitationModal`).
- ✔ Verificações: órfãs, campos em falta, duplicados, DOI, retratação (Crossref) e `apud` em excesso.
- ✔ Testes literais oficiais (`citationsOfficial.test.ts` e `citationRulesEngine.test.ts`) cobrindo ABNT NBR 10520/6023, NP ISO 690:2024, APA 7/6, Harvard, MLA 9, Chicago, Vancouver, IEEE e personalização declarativa (`197/197` a passar).
- ✔ Motor declarativo próprio (`citationRulesEngine.ts` + **Oficina de Regras de Citação** em `CitationStyleRulesModal.tsx`): edição manual completa de citação no texto, ordenação/autores da bibliografia, modelos por tipo de obra e substituições por tipo CSL, com pré-visualização em tempo real, persistência local e importação/exportação JSON (sem depender de `citeproc-js`).

## Fase 3 · Metodologia e Checklists
- ✔ Assistente 20Q de método, 12 famílias metodológicas e técnicas de análise (Bardin, Braun & Clarke, Grounded Theory, Thiollent, Peffers/Hevner, Cochrane/Kitchenham, Arksey & O'Malley e **JBI Scoping 2020**).
- ✔ 17 checklists EQUATOR/APA vivas ligadas às secções, exportação Markdown/`.CSV` e diagrama PRISMA 2020 SVG automático.
- ✔ **Construtor guiado PICO / PICOS / PECO / PCC (JBI)** integrado na Bússola (`PicoPccBuilderCard`): formulação automática de pergunta PT/EN, geração de string booleana (`AND`/`OR`) copiável, critérios de elegibilidade/bases, aplicação à Pergunta de Partida e inserção de quadro estruturado na Metodologia.
- ✔ Todas as 59 entradas de `SOURCE_REFS` verificadas com DOIs/ISBNs/edições oficiais (incluindo `JBI_SCOPING_2020` DOI `10.46658/JBIMES-20-12`, Gregor & Hevner, 2013 em `HEVNER_DSR_2004`, UAN FCS/DGAP e UCAN ISUP JP II).

## Fase 4 · Exportação e Equações/Gráficos
- ✔ DOCX no navegador (OMML nativo editável, notas de rodapé nativas, pré-textuais com listas antes do Sumário, `PAGEREF`, títulos a preto).
- ✔ PDF via pré-visualização paginada própria (`@page`, listas antes do Sumário) e LaTeX (`abnTeX2` e `article` + `referencias.bib` em `.ZIP`).
- ✔ Importação de `.DOCX` e compilação `tese-artigos` (integral ou artigo autónomo IMRaD).
- ✔ Equações com construtor visual SVG/OMML e gráficos científicos (cartesiano, reta numérica, linhas, barras agrupadas, dispersão OLS + CSV/TSV).
- ✔ Auditoria de paridade DOCX vs PDF (`docxPdfParity.test.ts`): ordem estrutural ABNT 2024 (pré-textuais, corpo e pós-textuais), dimensões A4, margens UCAN (`3/2/3,5/2 cm` em twips) e round-trip `.ZIP` de `figuras/` e `anexos/`.

## Fase 5 · Assistente (4 abas), Revisão & Banca e Inovações
- ✔ 4 abas consolidadas (`Planejar`, `Ao Vivo`, `Citações`, `Revisão`), janela flutuante, fluxos guiados por fase, Argumentar (Walton/Toulmin/hedging) e «Estou preso».
- ✔ Matriz de amarração, rubricas configuráveis (**+ preset oficial UCAN · ISUP JP II de 20 valores**), simulação de arguição, esquema reverso com confirmação por bloco.
- ✔ Fichamento com rede bidirecional **Zettelkasten (`Z1`/`Z1a`, tags, backlinks, síntese HTML)**, **grafo visual interativo SVG (`ZettelGraphCard`)** com layout determinístico força-dirigido, contagem de grupos/isoladas, destaque de vizinhos, ligação bidirecional rápida e salto para a ficha, e **drag-and-drop** de fichas para o editor ProseMirror.
- ✔ Modo sessão (Pomodoro + meta + campo «próximo passo») e IA opcional (Gemini via `/api/ai/suggest`) com regra anti-fabricação.

## Fase 6 · Perfis e Comunidade
- ✔ Exportar e importar perfis institucionais (`.profile.json`) e **pacotes de catálogo (`.catalog.json`: perfis, estilos académicos e rubricas)** em `ProfileCoverModal`.
- ✔ Guia de contribuição (`CONTRIBUTING.md`) com regras de `sourceRef` e checklist de verificação.
