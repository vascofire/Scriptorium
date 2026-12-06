# Estado de implementação face ao plano (6 dez 2026)

Legenda: ✔ feito · ◐ parcial · ✗ por fazer.

## Fase 0 · Fundamentos
- ✔ Instalação limpa com `npm install` (conflito esbuild/vite resolvido), `engines`, nome do pacote, dependências sem uso removidas.
- ✔ Runner de testes (`npm test`), CI pronto em `docs/ci.yml.exemplo` (copiar para `.github/workflows/ci.yml`; exige token com permissão de workflows), `sourceRef` com estados `verificado` / `a_confirmar`.
- ◐ `App.tsx` e `RightAssistant.tsx` ainda são muito grandes; `i18n.ts` existe mas nenhum componente o usa.

## Fase 1 · Editor e projeto
- ✔ Editor ProseMirror (citação, nota de rodapé, equação, figura de gráfico, quebra de página).
- ✗ Projeto em vários ficheiros e armazenamento por projeto (hoje: um projeto global em `localStorage`).
- ✗ Legendas numeradas de tabelas e figuras; referências cruzadas.

## Fase 2 · Perfis, APA e DOCX
- ✔ Perfis APA 7 (estudante e profissional), APA 6, ABNT 2024/2011, NP ISO 690:2024; capa com insígnias.
- ✔ Exportação DOCX no navegador; notas de rodapé nativas; títulos a preto; sem rota Pandoc.
- ◐ Papel por defeito dos perfis APA é Letter (decisão A4 vs Letter por tomar).
- ✗ PWA (manifest e service worker); fontes tipográficas locais.

## Fase 3 · Citações
- ✔ Estilos APA 7/6, ABNT, NP ISO 690, NP 405, Vancouver, IEEE, Chicago; BibTeX/RIS; DOI; verificações.
- ◐ Formatador próprio (não CSL); validar contra exemplos oficiais de cada norma.

## Fase 4 · Bússola e guia
- ✔ Bússola com deteção de desvio, matriz de amarração, esquema reverso, CARS, esquemas de Walton.
- ✔ «Estou preso» (aba Ao Vivo).
- ✗ Fluxos guiados por fase completos (só a Introdução tem guia); aba Argumentar própria.

## Fase 5 · Metodologia e Argumentar
- ✔ 12 metodologias com esqueleto, recomendação por 20 perguntas, diagrama PRISMA, banca.
- ✗ Checklists JARS/CONSORT/STROBE/COREQ como itens ligados ao texto.

## Fase 6 · Equações e gráficos
- ◐ Equações em LaTeX com paleta e pré-visualização (sem edição visual; PNG no DOCX, não OMML).
- ◐ Gráficos: plano cartesiano e eixo numérico; faltam linha/barras/dispersão a partir de dados.

## Fase 7 · Outras normas e comunidade
- ✔ ABNT, NP ISO 690, Vancouver, IEEE, Chicago (estilos e perfis).
- ✗ Modo sessão, IA opcional, interface em inglês, LaTeX/abnTeX2.
