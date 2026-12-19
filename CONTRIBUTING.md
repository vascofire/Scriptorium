# Guia de Contribuição — Scriptorium

Obrigado por contribuir para o **Scriptorium**. Todo o conteúdo normativo, metodológico e bibliográfico da aplicação segue o princípio **«nada fictício»**: cada regra, perfil, checklist ou estilo deve apontar para uma fonte real e verificável (`sourceRef`).

## 1. Adicionar um Perfil Institucional

1. **Registar a fonte (`SOURCE_REFS`)** em `src/data/academicCatalog.ts`:
   - Preencha `id`, `type` (`'norma' | 'guia' | 'manual' | 'artigo' | 'livro'`), `citation`, `edition`, `locator` (páginas/artigos), `status` (`'verificado'` ou `'a_confirmar'`) e `verifiedDate`.
   - **Licenças**: para normas pagas (ABNT, ISO), cite a edição oficial e a nota de licença; nunca reproduza o texto normativo integral.
2. **Declarar o perfil em `BUILT_IN_PROFILES`** (ou exportar como `.profile.json` / `.catalog.json` via interface **Capa & Perfil → Exportar Pacote**):
   - Configure `page` (tamanho, margens em cm), `typography` (fonte, corpo, entrelinha, recuos), `headings` (numeração, caixa alta, quebra de página), `pagination` (pré-textuais, posição do número), `cover` (elementos opcionais) e `limits` (palavras do título, resumo, corpo, referências).
   - Exemplo real de referência: `uan-fcs-dgap` (Luanda, Angola) e `ucan-isup-jp2` (Luanda, Angola).
3. **Rubricas de banca (opcional)**: se o manual institucional definir critérios oficiais de avaliação, exporte-os em JSON ou adicione uma constante (ex.: `UCAN_ISUP_JURY_RUBRICS`).

## 2. Adicionar Metodologias, Técnicas ou Checklists

- Declare novas famílias em `DEFAULT_METHODOLOGIES`, técnicas em `analysisTechniques` ou listas de verificação em `REPORTING_CHECKLISTS` dentro de `src/data/academicCatalog.ts`.
- Todas as entradas exigem `sourceRef` válido — verificado automaticamente por `verifyAllCatalogSourceRefs()`.

## 3. Adicionar ou Ajustar Estilos de Citação

- Atualize `CITATION_STYLES_META` em `src/data/academicCatalog.ts` com `sourceRef`, exemplos parentético e narrativo e resumo da regra.
- Implemente as regras em `src/utils/citations.ts` (`formatInlineCitation` e `formatBibliographyEntryHtml`).
- Adicione exemplos literais verificáveis em `src/utils/citationsOfficial.test.ts` (autores múltiplos, `et al.`, capítulos, periódicos com volume/fascículo/páginas e DOI/URL).

## 4. Partilhar Pacotes da Comunidade (`.catalog.json`)

Use **Capa & Perfil → Exportar Pacote** para gerar um ficheiro `scriptorium-catalog.catalog.json` com:

```json
{
  "format": "scriptorium-catalog-pack",
  "version": 1,
  "exportedAt": "2026-12-19T00:00:00.000Z",
  "profiles": [],
  "academicStyles": [],
  "juryRubrics": []
}
```

O importador (`Importar JSON`) aceita tanto `.profile.json` individuais como pacotes `.catalog.json`.

## 5. Verificação Antes de Submeter

Execute sempre os três comandos abaixo sem erros:

```bash
npm run lint    # tsc --noEmit
npm test        # tsx --test src/utils/*.test.ts
npm run build   # vite build
```
