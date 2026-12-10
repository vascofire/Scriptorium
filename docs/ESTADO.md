# Estado de implementação face ao plano (6 dez 2026)

Legenda: ✔ feito · ◐ parcial · ✗ por fazer.

## Fase 0 · Fundamentos
- ✔ Instalação limpa com `npm install` (conflito esbuild/vite resolvido), `engines`, nome do pacote, dependências sem uso removidas.
- ✔ Runner de testes (`npm test`), CI em `.github/workflows/ci.yml` (lint, testes e build), `sourceRef` com estados `verificado` / `a_confirmar`.
- ◐ `App.tsx` e `RightAssistant.tsx` ainda são muito grandes; `i18n.ts` existe mas nenhum componente o usa.

## Fase 1 · Editor e projeto
- ✔ Editor ProseMirror (citação, nota de rodapé, equação, figura de gráfico, quebra de página).
- ✔ Projeto em vários ficheiros e armazenamento por projeto (workspaces com secções `.md` ordenadas, referências, fichas e checklist isolados por projeto e exportação `.ZIP`).
- ✔ Legendas numeradas de tabelas e figuras; referências cruzadas (`Figura X` / `Tabela X` com numeração automática, sincronização em tempo real e lista pré-textual).

## Fase 2 · Perfis, APA e DOCX
- ✔ Perfis APA 7 (estudante e profissional), APA 6, ABNT 2024/2011, NP ISO 690:2024; capa com insígnias.
- ✔ Exportação DOCX no navegador; notas de rodapé nativas; títulos a preto; sem rota Pandoc.
- ✔ Papel dos perfis APA configurável entre A4 (por defeito) e US Letter (decisão tomada com seletor persistente em Opções e Capa & Perfil).
- ✔ PWA completo (`manifest.webmanifest`, service worker com offline total, ícones PNG/maskable e controlo de instalação/offline) e fontes tipográficas locais (`@fontsource/*`).

## Fase 3 · Citações
- ✔ Estilos APA 7/6, ABNT, NP ISO 690, NP 405, Vancouver, IEEE, Chicago; BibTeX/RIS; DOI; verificações.
- ◐ Formatador próprio (não CSL); validar contra exemplos oficiais de cada norma.

## Fase 4 · Bússola e guia
- ✔ Bússola com deteção de desvio, matriz de amarração, esquema reverso, CARS, esquemas de Walton.
- ✔ «Estou preso» (aba Ao Vivo).
- ✔ Fluxos guiados por fase completos (6 fases: Introdução/CARS, Enquadramento, Metodologia, Resultados, Discussão, Conclusão); aba Argumentar própria com esquemas de Walton, Toulmin e modalizadores epistémicos.

## Fase 5 · Metodologia e Argumentar
- ✔ 12 metodologias com esqueleto, recomendação por 20 perguntas, diagrama PRISMA, banca.
- ✔ Checklists JARS/CONSORT/STROBE/COREQ/PRISMA/GRAMMS/SANRA como itens vivos ligados às secções do texto, com deteção automática, salto no editor e exportação Markdown/CSV para submissão.

## Fase 6 · Equações e gráficos
- ✔ Equações em LaTeX com Construtor Visual de blocos (fração, raiz, somatório/integral, limite, índices e grelha de matrizes/sistemas), paleta ao cursor, pré-visualização SVG e exportação OMML nativa editável no DOCX.
- ✔ Gráficos científicos: plano cartesiano, reta numérica, gráfico de linhas, barras agrupadas e dispersão (X,Y) com tendência linear OLS e importador CSV/TSV editável.

## Fase 7 · Outras normas e comunidade
- ✔ ABNT, NP ISO 690, Vancouver, IEEE, Chicago (estilos e perfis).
- ✗ Modo sessão, IA opcional, interface em inglês, LaTeX/abnTeX2.
