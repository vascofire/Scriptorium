import type {
  AcademicMeta,
  ChartBuilderSpec,
  CitationStyleId,
  CslReference,
  InstitutionProfile,
} from '../types/editor';
import { exportBibTeX } from './citations';
import {
  buildSubjectIndexEntries,
  extractDocumentIndices,
  normalizeAcronymList,
  normalizeGlossaryList,
  normalizeIndexTerms,
  normalizePostTextualBlocks,
  normalizeSymbolList,
} from './academicEngine';
import {
  analyzeDocumentSectionStructure,
  getHeadingLevelFromTag,
  isUnnumberedAcademicHeading,
  resolveEffectiveHeadingLevel,
  shouldOmitDocumentTitleInBody,
  stripLeadingSectionNumber,
} from './sectionBreakPolicy';

export interface LatexExportParams {
  title: string;
  author: string;
  docHtml: string;
  profile: InstitutionProfile;
  meta: AcademicMeta;
  citationStyle: CitationStyleId;
  citations: CslReference[];
}

function escTex(str: string): string {
  return (str || '')
    .replace(/\\/g, '\\textbackslash{}')
    .replace(/([%$&#_{}])/g, '\\$1')
    .replace(/~/g, '\\textasciitilde{}')
    .replace(/\^/g, '\\textasciicircum{}');
}

function slugId(raw: string): string {
  return (raw || 'item')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9:-]+/g, '-');
}

function getParserDom(html: string): Document {
  if (typeof DOMParser !== 'undefined') {
    return new DOMParser().parseFromString(`<div>${html || ''}</div>`, 'text/html');
  }
  throw new Error('DOMParser não disponível para exportação LaTeX.');
}

function inlineNodeToTex(node: Node): string {
  if (node.nodeType === 3) {
    return escTex(node.textContent || '');
  }
  if (node.nodeType !== 1) return '';
  const el = node as Element;
  const tag = el.tagName.toLowerCase();

  if (tag === 'br') return '\\\\\n';

  // Inline equation node (schema emits data-type="equation" + pm-equation-inline/block)
  if (
    el.getAttribute('data-type') === 'equation' ||
    el.getAttribute('data-type') === 'math' ||
    el.classList.contains('pm-equation-inline') ||
    el.classList.contains('pm-equation-block') ||
    el.classList.contains('pm-math-node')
  ) {
    const latex = el.getAttribute('data-latex') || '';
    const display =
      el.getAttribute('data-display') === 'true' ||
      el.classList.contains('pm-equation-block');
    return display ? `\n\\[\n${latex}\n\\]\n` : `$${latex}$`;
  }

  // Inline citation node
  if (el.getAttribute('data-type') === 'citation' || el.classList.contains('pm-citation-chip')) {
    const key = el.getAttribute('data-cite-key') || 'ref';
    const mode = el.getAttribute('data-mode') || el.getAttribute('data-cite-mode') || 'parenthetical';
    const loc = el.getAttribute('data-locator') || '';
    const opt = loc ? `[${escTex(loc)}]` : '';
    return mode === 'narrative' ? `\\textcite${opt}{${key}}` : `\\cite${opt}{${key}}`;
  }

  // Inline cross-reference node
  if (el.getAttribute('data-type') === 'cross-ref' || el.classList.contains('pm-crossref-chip')) {
    const targetType = el.getAttribute('data-target-type') === 'table' ? 'tbl' : 'fig';
    const targetId = slugId(el.getAttribute('data-target-id') || '1');
    const prefix = targetType === 'tbl' ? 'Tabela' : 'Figura';
    return `${prefix}~\\ref{${targetType}:${targetId}}`;
  }

  // Inline footnote node (schema emits data-note + pm-footnote-chip)
  if (
    el.getAttribute('data-type') === 'footnote' ||
    el.classList.contains('pm-footnote-chip') ||
    el.classList.contains('pm-footnote-marker')
  ) {
    const txt =
      el.getAttribute('data-note') ||
      el.getAttribute('data-note-text') ||
      el.textContent ||
      '';
    return `\\footnote{${escTex(txt)}}`;
  }

  if (tag === 'img') {
    const src = (el.getAttribute('src') || '').trim();
    const alt = (el.getAttribute('alt') || 'Imagem').trim();
    if (src && !src.startsWith('data:') && !/^https?:\/\//i.test(src)) {
      return `\\includegraphics[width=0.75\\linewidth]{${escTex(src)}}`;
    }
    return `\\textit{[Imagem: ${escTex(alt)}]}`;
  }

  const inner = Array.from(el.childNodes).map(inlineNodeToTex).join('');
  if (tag === 'strong' || tag === 'b') return `\\textbf{${inner}}`;
  if (tag === 'em' || tag === 'i') return `\\textit{${inner}}`;
  if (tag === 'u') return `\\underline{${inner}}`;
  if (tag === 'code') return `\\texttt{${inner}}`;
  if (tag === 'sup') return `\\textsuperscript{${inner}}`;
  if (tag === 'sub') return `\\textsubscript{${inner}}`;
  if (tag === 'a') {
    const href = el.getAttribute('href') || '';
    return href ? `\\href{${escTex(href)}}{${inner}}` : inner;
  }
  return inner;
}

function tableElementToTex(tableEl: Element, tblIdx: number): string {
  const caption = (tableEl.getAttribute('data-caption') || '').trim();
  const tableId = slugId(tableEl.getAttribute('data-table-id') || `tbl-${tblIdx}`);
  const rows = Array.from(tableEl.querySelectorAll('tr'));
  if (rows.length === 0) return '';
  const colCount = Math.max(1, ...rows.map((r) => r.querySelectorAll('th, td').length));
  const spec = Array.from({ length: colCount }, () => 'l').join(' ');
  const rowLines = rows.map((r, rIdx) => {
    const cells = Array.from(r.querySelectorAll('th, td'));
    const txt = Array.from({ length: colCount }, (_, i) => {
      const cell = cells[i];
      if (!cell) return '';
      return Array.from(cell.childNodes).map(inlineNodeToTex).join('').trim();
    }).join(' & ');
    return rIdx === 0 ? `${txt} \\\\ \\hline` : `${txt} \\\\`;
  });

  const lines: string[] = [
    '\\begin{table}[htbp]',
    '  \\centering',
  ];
  if (caption) {
    lines.push(`  \\caption{${escTex(caption)}}`);
  }
  lines.push(`  \\label{tbl:${tableId}}`);
  lines.push(`  \\begin{tabular}{${spec}}`);
  lines.push('    \\hline');
  rowLines.forEach((line) => lines.push(`    ${line}`));
  lines.push('    \\hline');
  lines.push('  \\end{tabular}');
  lines.push('\\end{table}');
  return lines.join('\n');
}

export function generateBibtexFromLibrary(refs: CslReference[]): string {
  if (!refs || refs.length === 0) return '% Sem referências bibliográficas';
  return exportBibTeX(refs);
}

export function generateLatexDocument(params: LatexExportParams): {
  tex: string;
  bibtex: string;
  filename: string;
} {
  const { title, author, docHtml, profile, meta, citations } = params;
  const isAbnt =
    profile.standardFamily === 'abnt2024' || profile.standardFamily === 'abnt2011';
  const paperOpt = profile.page.size === 'Letter' ? 'letterpaper' : 'a4paper';
  const ptOpt = `${Math.round(profile.typography.fontSizePt || 12)}pt`;

  const dom = getParserDom(docHtml);
  const root = dom.body.firstElementChild || dom.body;
  const bodyBlocks: string[] = [];
  let figCounter = 0;
  let tblCounter = 0;

  const childNodes = Array.from(root.children);
  const childDescriptors = childNodes.map((child) => {
    const tagName = child.tagName.toUpperCase();
    const isPageBreak =
      (tagName === 'DIV' || tagName === 'HR') &&
      (child.getAttribute('data-type') === 'page-break' ||
        child.getAttribute('data-page-break') === 'true' ||
        child.classList?.contains('page-break-marker'));
    return {
      tagName,
      text: (child.textContent || '').trim(),
      isPageBreak,
    };
  });
  const sectionPlan = analyzeDocumentSectionStructure(childDescriptors);
  const omitDocTitle = shouldOmitDocumentTitleInBody(sectionPlan, profile);
  const hasBib = citations && citations.length > 0;
  const hasExistingReferencesSection = Array.from(sectionPlan.referencesHeadingIndices).some(
    (idx) => !sectionPlan.trailingPlaceholderRefIndices.has(idx)
  );

  const docIndices = extractDocumentIndices(docHtml);

  childNodes.forEach((el, elIdx) => {
    if (omitDocTitle && elIdx === sectionPlan.documentTitleBlockIndex) {
      return;
    }
    if (hasBib && sectionPlan.trailingPlaceholderRefIndices.has(elIdx)) {
      return;
    }
    const tag = el.tagName.toLowerCase();
    const shouldBreak =
      bodyBlocks.length > 0 &&
      ((profile.headings.primarySectionNewPage && sectionPlan.breakHeadingIndices.has(elIdx)) ||
        sectionPlan.referencesHeadingIndices.has(elIdx));

    const rawLvl = getHeadingLevelFromTag(tag);
    if (rawLvl !== null) {
      const effLvl = resolveEffectiveHeadingLevel(rawLvl, sectionPlan.primaryHeadingLevel);
      const rawTxt = (el.textContent || '').trim();
      const isDocTitle = elIdx === sectionPlan.documentTitleBlockIndex;
      const isUnnumbered =
        isDocTitle ||
        sectionPlan.referencesHeadingIndices.has(elIdx) ||
        isUnnumberedAcademicHeading(rawTxt);
      const cleanTxt = escTex(stripLeadingSectionNumber(rawTxt));

      if (isDocTitle) {
        bodyBlocks.push(
          `\\begin{center}\n  \\textbf{\\large ${cleanTxt}}\n\\end{center}`
        );
        return;
      }

      const needsClearpage = shouldBreak && (!isAbnt || effLvl > 1 || isUnnumbered);
      if (needsClearpage) {
        bodyBlocks.push(profile.pagination.doubleSided ? '\\cleardoublepage' : '\\clearpage');
      }

      const cmd = isAbnt
        ? effLvl === 1
          ? isUnnumbered
            ? '\\chapter*'
            : '\\chapter'
          : effLvl === 2
          ? isUnnumbered
            ? '\\section*'
            : '\\section'
          : effLvl === 3
          ? isUnnumbered
            ? '\\subsection*'
            : '\\subsection'
          : isUnnumbered
          ? '\\subsubsection*'
          : '\\subsubsection'
        : effLvl === 1
        ? isUnnumbered
          ? '\\section*'
          : '\\section'
        : effLvl === 2
        ? isUnnumbered
          ? '\\subsection*'
          : '\\subsection'
        : effLvl === 3
        ? isUnnumbered
          ? '\\subsubsection*'
          : '\\subsubsection'
        : '\\paragraph';

      bodyBlocks.push(`${cmd}{${cleanTxt}}`);
    } else if (tag === 'blockquote') {
      const inner = inlineNodeToTex(el).trim();
      bodyBlocks.push(
        isAbnt
          ? `\\begin{citacao}\n${inner}\n\\end{citacao}`
          : `\\begin{quote}\n${inner}\n\\end{quote}`
      );
    } else if (tag === 'ul' || tag === 'ol') {
      const env = tag === 'ul' ? 'itemize' : 'enumerate';
      const items = Array.from(el.querySelectorAll(':scope > li'))
        .map((li) => `  \\item ${inlineNodeToTex(li).trim()}`)
        .join('\n');
      bodyBlocks.push(`\\begin{${env}}\n${items}\n\\end{${env}}`);
    } else if (tag === 'pre') {
      bodyBlocks.push(`\\begin{verbatim}\n${el.textContent || ''}\n\\end{verbatim}`);
    } else if (tag === 'hr') {
      if (el.getAttribute('data-page-break') === 'true' || el.getAttribute('data-type') === 'page-break') {
        bodyBlocks.push('\\newpage');
      } else {
        bodyBlocks.push('\\hrulefill');
      }
    } else if (tag === 'div' && el.getAttribute('data-type') === 'page-break') {
      bodyBlocks.push('\\newpage');
    } else if (tag === 'table') {
      tblCounter += 1;
      bodyBlocks.push(tableElementToTex(el, tblCounter));
    } else if (
      tag === 'figure' ||
      el.getAttribute('data-type') === 'chart-figure' ||
      el.getAttribute('data-type') === 'chart' ||
      el.classList.contains('pm-chart-figure')
    ) {
      figCounter += 1;
      const rawSpec = el.getAttribute('data-spec') || el.getAttribute('data-chart-spec');
      let caption =
        (el.getAttribute('data-caption') || '').trim() ||
        el.querySelector('.pm-chart-caption, figcaption')?.textContent?.trim() ||
        `Figura ${figCounter}`;
      let figId = el.getAttribute('data-figure-id') || `fig-${figCounter}`;
      if (rawSpec) {
        try {
          const parsed = JSON.parse(rawSpec) as ChartBuilderSpec;
          if (parsed.caption) caption = parsed.caption;
          if (parsed.figureId) figId = parsed.figureId;
        } catch {
          // ignore
        }
      }
      bodyBlocks.push(
        [
          '\\begin{figure}[htbp]',
          '  \\centering',
          `  \\fbox{\\parbox{0.85\\textwidth}{\\centering\\vspace{1.2cm}\\textit{[Figura inserida do Scriptorium: ${escTex(caption)}]}\\vspace{1.2cm}}}`,
          `  \\caption{${escTex(caption)}}`,
          `  \\label{fig:${slugId(figId)}}`,
          '\\end{figure}',
        ].join('\n')
      );
    } else if (
      el.getAttribute('data-type') === 'equation' ||
      el.getAttribute('data-type') === 'math' ||
      el.classList.contains('pm-equation-block') ||
      el.classList.contains('pm-math-node')
    ) {
      const latex = el.getAttribute('data-latex') || '';
      const eqLabel = (el.getAttribute('data-label') || '').trim();
      bodyBlocks.push(
        eqLabel ? `\\begin{equation}\n${latex}\n\\end{equation}` : `\\[\n${latex}\n\\]`
      );
    } else if (tag === 'p') {
      const imgs = Array.from(el.querySelectorAll('img'));
      if (imgs.length > 0 && !(el.textContent || '').trim()) {
        imgs.forEach((imgEl) => {
          figCounter += 1;
          const src = (imgEl.getAttribute('src') || '').trim();
          const alt = (imgEl.getAttribute('alt') || `Figura ${figCounter}`).trim();
          const hasLocalFile = Boolean(src && !src.startsWith('data:') && !/^https?:\/\//i.test(src));
          bodyBlocks.push(
            [
              '\\begin{figure}[htbp]',
              '  \\centering',
              hasLocalFile
                ? `  \\includegraphics[width=0.8\\textwidth]{${escTex(src)}}`
                : `  \\fbox{\\parbox{0.8\\textwidth}{\\centering\\vspace{1cm}\\textit{[Imagem inserida: ${escTex(alt)}]}\\vspace{1cm}}}`,
              `  \\caption{${escTex(alt)}}`,
              `  \\label{fig:img-${figCounter}}`,
              '\\end{figure}',
            ].join('\n')
          );
        });
      } else {
        const inner = inlineNodeToTex(el).trim();
        if (inner) bodyBlocks.push(inner);
      }
    }
  });

  const isApa = profile.standardFamily.startsWith('apa');
  const keywordsTex = meta.keywords.map(escTex).join('; ');
  const approvalNoteTex = `${meta.course ? `${escTex(meta.course)} — ` : ''}Trabalho académico apresentado à ${escTex(meta.institution || 'Instituição')}${meta.advisor ? `, sob orientação de ${escTex(meta.advisor)}` : ''}.`;
  const sortedAcronyms = normalizeAcronymList(meta.acronyms);
  const sortedSymbols = normalizeSymbolList(meta.symbols);
  const sortedGlossary = normalizeGlossaryList(meta.glossary);
  const normAppendices = normalizePostTextualBlocks(meta.appendices);
  const normAnnexes = normalizePostTextualBlocks(meta.annexes);
  const indexTerms = normalizeIndexTerms(meta.indexTerms);
  const indexEntries = buildSubjectIndexEntries(docHtml, indexTerms);
  const errataTex = (meta.errata || '').trim();
  const dedicationTex = (meta.dedication || '').trim();
  const acknowledgmentsTex = (meta.acknowledgments || '').trim();
  const epigraphTex = (meta.epigraph || '').trim();
  const bibStyle = isAbnt
    ? 'abntex2-alf'
    : params.citationStyle === 'apa-7' || params.citationStyle === 'apa-6'
    ? 'apalike'
    : params.citationStyle === 'ieee'
    ? 'ieeetr'
    : params.citationStyle === 'vancouver'
    ? 'unsrt'
    : 'plain';

  const doubleSided = Boolean(profile.pagination.doubleSided);
  const pageBreakCmd = doubleSided ? '\\cleardoublepage' : '\\clearpage';

  const preamble = isAbnt
    ? [
        `\\documentclass[${ptOpt},${doubleSided ? 'twoside,openright' : 'oneside'},${paperOpt},english,portuguese]{abntex2}`,
        '\\usepackage[utf8]{inputenc}',
        '\\usepackage[T1]{fontenc}',
        '\\usepackage{lmodern}',
        '\\usepackage{amsmath,amssymb}',
        '\\usepackage{graphicx}',
        '\\usepackage{hyperref}',
        '\\usepackage[alf]{abntex2cite}',
        '',
        `\\titulo{${escTex(title)}}`,
        `\\autor{${escTex(author || 'Autor(a)')}}`,
        `\\local{${escTex(meta.city || 'Lisboa')}}`,
        `\\data{${escTex(meta.year || String(new Date().getFullYear()))}}`,
        meta.institution ? `\\instituicao{${escTex(meta.institution)}}` : '',
        meta.advisor ? `\\orientador{${escTex(meta.advisor)}}` : '',
        '\\begin{document}',
        profile.cover.enabled && profile.cover.includeSpine
          ? [
              '% Lombada (ABNT NBR 12225)',
              `% ${escTex([author || 'Autor(a)', title || 'Título do Trabalho', meta.year || ''].filter(Boolean).join(' · '))}`,
            ].join('\n')
          : '',
        profile.cover.enabled ? '\\imprimircapa' : '',
        profile.cover.enabled && (profile.cover.includeCatalogCardSpace || profile.cover.includeApprovalSheet)
          ? '\\imprimirfolhaderosto'
          : '',
        errataTex
          ? [
              '\\begin{errata}',
              `  ${escTex(author || 'Autor(a)')}. ${escTex(title || 'Título do Trabalho')}. ${escTex([meta.city, meta.year].filter(Boolean).join(', '))}.`,
              '',
              `  ${escTex(errataTex)}`,
              '\\end{errata}',
            ].join('\n')
          : '',
        profile.cover.enabled && profile.cover.includeCatalogCardSpace
          ? [
              '\\begin{fichacatalografica}',
              '  \\vspace*{\\fill}',
              '  \\begin{center}',
              '    \\fbox{\\parbox{0.82\\textwidth}{\\small',
              '      \\textbf{Ficha Catalográfica (CIP)}\\\\[4pt]',
              `      ${escTex(author || 'Autor(a)')}. ${escTex(title || 'Título do Trabalho')} / ${escTex(author || 'Autor(a)')}. --- ${escTex([meta.city, meta.year].filter(Boolean).join(', '))}. ${escTex(meta.institution || '')}.`,
              '    }}',
              '  \\end{center}',
              '\\end{fichacatalografica}',
            ].join('\n')
          : '',
        profile.cover.enabled && profile.cover.includeApprovalSheet
          ? [
              '\\begin{folhadeaprovacao}',
              '  \\begin{center}',
              '    {\\ABNTEXchapterfont\\large\\imprimirautor}\\\\[1.5cm]',
              '    {\\ABNTEXchapterfont\\bfseries\\Large\\imprimirtitulo}',
              '  \\end{center}',
              '  \\vspace*{1cm}',
              `  \\hspace*{0.42\\textwidth}\\parbox{0.58\\textwidth}{${approvalNoteTex}}\\\\[2cm]`,
              '  \\assinatura{\\textbf{Orientador(a) / Júri}}',
              '  \\vspace*{\\fill}',
              '\\end{folhadeaprovacao}',
            ].join('\n')
          : '',
        dedicationTex
          ? [
              '\\begin{dedicatoria}',
              '  \\vspace*{\\fill}',
              '  \\begin{flushright}',
              `    \\textit{${escTex(dedicationTex)}}`,
              '  \\end{flushright}',
              '  \\vspace*{2.5cm}',
              '\\end{dedicatoria}',
            ].join('\n')
          : '',
        acknowledgmentsTex
          ? `\\begin{agradecimentos}\n${escTex(acknowledgmentsTex)}\n\\end{agradecimentos}`
          : '',
        epigraphTex
          ? [
              '\\begin{epigrafe}',
              '  \\vspace*{\\fill}',
              '  \\begin{flushright}',
              `    \\textit{${escTex(epigraphTex)}}`,
              '  \\end{flushright}',
              '  \\vspace*{2.5cm}',
              '\\end{epigrafe}',
            ].join('\n')
          : '',
        profile.cover.includeAbstract && meta.abstractPt
          ? `\\begin{resumo}\n${escTex(meta.abstractPt)}\n\n\\textbf{Palavras-chave:} ${keywordsTex}.\n\\end{resumo}`
          : '',
        profile.cover.includeAbstract && meta.abstractEn
          ? `\\begin{resumo}[Abstract]\n${escTex(meta.abstractEn)}\n\\end{resumo}`
          : '',
        profile.cover.includeListOfFigures && docIndices.figures.length > 0
          ? '\\pdfbookmark[0]{\\listfigurename}{lof}\n\\listoffigures*\n\\cleardoublepage'
          : '',
        profile.cover.includeListOfTables && docIndices.tables.length > 0
          ? '\\pdfbookmark[0]{\\listtablename}{lot}\n\\listoftables*\n\\cleardoublepage'
          : '',
        profile.cover.includeListOfAcronyms && sortedAcronyms.length > 0
          ? [
              '\\begin{siglas}',
              ...sortedAcronyms.map(
                (a) => `  \\item[${escTex(a.acronym)}] ${escTex(a.expansion || '')}`
              ),
              '\\end{siglas}',
            ].join('\n')
          : '',
        profile.cover.includeListOfSymbols && sortedSymbols.length > 0
          ? [
              '\\begin{simbolos}',
              ...sortedSymbols.map(
                (s) => `  \\item[$ ${escTex(s.symbol)} $] ${escTex(s.description || '')}`
              ),
              '\\end{simbolos}',
            ].join('\n')
          : '',
        profile.cover.includeToc ? '\\pdfbookmark[0]{\\contentsname}{toc}\n\\tableofcontents*\n\\cleardoublepage' : '',
        '\\textual',
      ]
    : [
        `\\documentclass[${ptOpt},${doubleSided ? 'twoside,' : ''}${paperOpt}${isApa && profile.cover.enabled ? ',titlepage' : ''}]{article}`,
        '\\usepackage[utf8]{inputenc}',
        '\\usepackage[T1]{fontenc}',
        `\\usepackage[top=${profile.page.marginTopCm}cm,bottom=${profile.page.marginBottomCm}cm,left=${profile.page.marginLeftCm}cm,right=${profile.page.marginRightCm}cm]{geometry}`,
        '\\usepackage{setspace}',
        '\\usepackage{amsmath,amssymb}',
        '\\usepackage{graphicx}',
        '\\usepackage{hyperref}',
        `\\setstretch{${profile.typography.lineSpacing || 1.5}}`,
        !profile.headings.numberedSections ? '\\setcounter{secnumdepth}{0}' : '',
        '',
        `\\title{${escTex(title)}}`,
        `\\author{${escTex(author || 'Autor(a)')}${meta.institution ? ` \\\\ \\small ${escTex(meta.institution)}` : ''}}`,
        `\\date{${escTex(meta.year || '')}}`,
        '',
        '\\begin{document}',
        profile.cover.enabled && profile.cover.includeSpine
          ? `% Lombada (ABNT NBR 12225): ${escTex([author || 'Autor(a)', title || 'Título do Trabalho', meta.year || ''].filter(Boolean).join(' · '))}`
          : '',
        profile.cover.enabled ? '\\maketitle' : '',
        errataTex
          ? `\\clearpage\n\\section*{Errata}\n${escTex(errataTex)}\n\\newpage`
          : '',
        dedicationTex
          ? [
              '\\clearpage',
              '\\thispagestyle{empty}',
              '\\vspace*{\\fill}',
              '\\begin{flushright}',
              `  \\textit{${escTex(dedicationTex)}}`,
              '\\end{flushright}',
              '\\newpage',
            ].join('\n')
          : '',
        acknowledgmentsTex
          ? `\\section*{Agradecimentos}\n${escTex(acknowledgmentsTex)}\n\\newpage`
          : '',
        epigraphTex
          ? [
              '\\clearpage',
              '\\thispagestyle{empty}',
              '\\vspace*{\\fill}',
              '\\begin{flushright}',
              `  \\textit{${escTex(epigraphTex)}}`,
              '\\end{flushright}',
              '\\newpage',
            ].join('\n')
          : '',
        profile.cover.includeAbstract && meta.abstractPt
          ? `\\begin{abstract}\n${escTex(meta.abstractPt)}${keywordsTex ? `\n\n\\noindent\\textbf{Keywords / Palavras-chave:} ${keywordsTex}.` : ''}\n\\end{abstract}${isApa && profile.cover.enabled ? '\n\\newpage' : ''}`
          : '',
        profile.cover.includeAbstract && meta.abstractEn
          ? `\\renewcommand{\\abstractname}{Abstract}\n\\begin{abstract}\n${escTex(meta.abstractEn)}\n\\end{abstract}`
          : '',
        profile.cover.includeToc ? '\\tableofcontents\n\\newpage' : '',
        profile.cover.includeListOfFigures && docIndices.figures.length > 0
          ? '\\listoffigures\n\\newpage'
          : '',
        profile.cover.includeListOfTables && docIndices.tables.length > 0
          ? '\\listoftables\n\\newpage'
          : '',
        profile.cover.includeListOfAcronyms && sortedAcronyms.length > 0
          ? [
              '\\section*{Lista de Abreviaturas e Siglas}',
              '\\begin{description}',
              ...sortedAcronyms.map(
                (a) => `  \\item[${escTex(a.acronym)}] ${escTex(a.expansion || '')}`
              ),
              '\\end{description}',
              '\\newpage',
            ].join('\n')
          : '',
        profile.cover.includeListOfSymbols && sortedSymbols.length > 0
          ? [
              '\\section*{Lista de Símbolos}',
              '\\begin{description}',
              ...sortedSymbols.map(
                (s) => `  \\item[${escTex(s.symbol)}] ${escTex(s.description || '')}`
              ),
              '\\end{description}',
              '\\newpage',
            ].join('\n')
          : '',
      ];

  const hasPostTextual =
    sortedGlossary.length > 0 ||
    normAppendices.length > 0 ||
    normAnnexes.length > 0 ||
    indexEntries.length > 0;
  const postTextualTex: string[] = [];
  if (hasPostTextual) {
    if (isAbnt) {
      postTextualTex.push('\\postextual');
    }
    if (sortedGlossary.length > 0) {
      postTextualTex.push(
        [
          isAbnt ? '\\chapter*{Glossário}' : `${pageBreakCmd}\n\\section*{Glossário}`,
          '\\begin{description}',
          ...sortedGlossary.map(
            (g) => `  \\item[${escTex(g.term)}] ${escTex(g.definition || '')}`
          ),
          '\\end{description}',
        ].join('\n')
      );
    }
    if (normAppendices.length > 0) {
      if (isAbnt) {
        postTextualTex.push(
          [
            '\\begin{apendicesenv}',
            '\\partapendices',
            ...normAppendices.map(
              (a) => `\\chapter{${escTex(a.title || `Apêndice ${a.label}`)}}\n${escTex(a.content)}`
            ),
            '\\end{apendicesenv}',
          ].join('\n')
        );
      } else {
        postTextualTex.push(
          [
            pageBreakCmd,
            '\\appendix',
            ...normAppendices.map(
              (a) => `\\section{${escTex(a.title || `Apêndice ${a.label}`)}}\n${escTex(a.content)}`
            ),
          ].join('\n')
        );
      }
    }
    if (normAnnexes.length > 0) {
      if (isAbnt) {
        postTextualTex.push(
          [
            '\\begin{anexosenv}',
            '\\partanexos',
            ...normAnnexes.map(
              (a) => `\\chapter{${escTex(a.title || `Anexo ${a.label}`)}}\n${escTex(a.content)}`
            ),
            '\\end{anexosenv}',
          ].join('\n')
        );
      } else {
        postTextualTex.push(
          [
            pageBreakCmd,
            '\\section*{Anexos}',
            ...normAnnexes.map(
              (a) => `\\subsection*{Anexo ${escTex(a.label)}${a.title ? ` — ${escTex(a.title)}` : ''}}\n${escTex(a.content)}`
            ),
          ].join('\n')
        );
      }
    }
    if (indexEntries.length > 0) {
      postTextualTex.push(
        [
          isAbnt ? '\\chapter*{Índice}' : `${pageBreakCmd}\n\\section*{Índice}`,
          '\\begin{description}',
          ...indexEntries.map(
            (e) =>
              `  \\item[${escTex(e.term)}] ${
                e.count > 0 ? `${e.count} ocorrência(s)` : '—'
              }`
          ),
          '\\end{description}',
        ].join('\n')
      );
    }
  }

  const bibtex = generateBibtexFromLibrary(citations);
  const closing = [
    '',
    ...(hasBib && !hasExistingReferencesSection ? [pageBreakCmd] : []),
    ...(hasBib && hasExistingReferencesSection
      ? [
          isAbnt
            ? '\\renewcommand{\\bibname}{}'
            : '\\renewcommand{\\refname}{}',
        ]
      : []),
    `\\bibliographystyle{${bibStyle}}`,
    hasBib ? '\\bibliography{referencias}' : '% \\bibliography{referencias}',
    ...postTextualTex,
    '\\end{document}',
  ];

  const tex = [...preamble.filter(Boolean), '', ...bodyBlocks, ...closing].join('\n\n');
  const safeSlug = slugId(title || 'documento') || 'documento';

  return {
    tex,
    bibtex,
    filename: `${safeSlug}.tex`,
  };
}
