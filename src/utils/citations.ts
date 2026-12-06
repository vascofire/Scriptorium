import type {
  CitationStyleId,
  CitationUsageIssue,
  CslAuthor,
  CslItemType,
  CslReference,
} from '../types/editor';

export interface FormatCitationOptions {
  style: CitationStyleId;
  mode: 'parenthetical' | 'narrative';
  locator?: string;
  numericIndex?: number;
  suppressAuthor?: boolean;
  apudAuthor?: string;
  firstMention?: boolean;
}

function initialsFromGiven(given: string, dotted = true): string {
  const parts = (given || '')
    .trim()
    .split(/[\s-]+/)
    .filter(Boolean);
  return parts
    .map((p) => (dotted ? `${p[0].toUpperCase()}.` : p[0].toUpperCase()))
    .join(dotted ? ' ' : '');
}

function formatAuthorsInline(
  authors: CslAuthor[],
  style: CitationStyleId,
  mode: 'parenthetical' | 'narrative',
  firstMention = true
): string {
  if (!authors || authors.length === 0) return 'Autor desconhecido';

  const getSurname = (a: CslAuthor, upper = false) => {
    const raw = a.literal || a.family || a.given || 'Autor';
    return upper ? raw.toUpperCase() : raw;
  };

  // ABNT NBR 10520 e NP ISO 690: apelido em maiúsculas dentro de parênteses.
  const upper =
    mode === 'parenthetical' &&
    (style === 'np-iso-690-2024' || style === 'np-405' || style === 'abnt-2023');
  const amp = mode === 'parenthetical' && (style === 'apa-7' || style === 'apa-6' || style === 'np-405')
    ? '&'
    : style === 'abnt-2023' || style === 'np-iso-690-2024'
    ? mode === 'parenthetical'
      ? ';'
      : 'e'
    : 'e';

  if (authors.length === 1) {
    return getSurname(authors[0], upper);
  }

  if (authors.length === 2) {
    const a1 = getSurname(authors[0], upper);
    const a2 = getSurname(authors[1], upper);
    return amp === ';' ? `${a1}; ${a2}` : `${a1} ${amp} ${a2}`;
  }

  // 3 or more authors
  if (style === 'apa-7') {
    return `${getSurname(authors[0], false)} et al.`;
  }

  if (style === 'apa-6') {
    if (authors.length <= 5 && firstMention) {
      const allButLast = authors
        .slice(0, -1)
        .map((a) => getSurname(a, false))
        .join(', ');
      const last = getSurname(authors[authors.length - 1], false);
      return mode === 'parenthetical' ? `${allButLast}, & ${last}` : `${allButLast} e ${last}`;
    }
    return `${getSurname(authors[0], false)} et al.`;
  }

  if (style === 'abnt-2023' || style === 'np-iso-690-2024' || style === 'np-405') {
    if (authors.length <= 3) {
      if (mode === 'parenthetical') {
        return authors.map((a) => getSurname(a, upper)).join('; ');
      }
      const allButLast = authors
        .slice(0, -1)
        .map((a) => getSurname(a, false))
        .join(', ');
      return `${allButLast} e ${getSurname(authors[authors.length - 1], false)}`;
    }
    return `${getSurname(authors[0], upper)} et al.`;
  }

  return `${getSurname(authors[0], upper)} et al.`;
}

export function formatInlineCitation(
  ref: CslReference,
  opts: FormatCitationOptions
): string {
  const { style, mode, locator, numericIndex = 1, suppressAuthor, apudAuthor, firstMention = true } = opts;
  const year = ref.issuedYear || 's.d.';
  const loc = (locator || '').trim();

  if (style === 'vancouver') {
    const base = `(${numericIndex})`;
    if (mode === 'narrative') {
      const surname = formatAuthorsInline(ref.authors, 'apa-7', 'narrative', firstMention);
      return `${surname} ${base}`;
    }
    return loc ? `(${numericIndex}, ${loc})` : base;
  }

  if (style === 'ieee') {
    const bracket = loc ? `[${numericIndex}, ${loc}]` : `[${numericIndex}]`;
    return mode === 'narrative' ? `em ${bracket}` : bracket;
  }

  const authorText = formatAuthorsInline(ref.authors, style, mode, firstMention);
  const apudPart = apudAuthor ? ` apud ${apudAuthor}` : '';

  if (style === 'chicago') {
    const cleanLoc = loc.replace(/^p\.\s*/i, '');
    if (mode === 'narrative') {
      return cleanLoc ? `${authorText} (${year}, ${cleanLoc})` : `${authorText} (${year})`;
    }
    if (suppressAuthor) return cleanLoc ? `(${year}, ${cleanLoc})` : `(${year})`;
    return cleanLoc ? `(${authorText}${apudPart} ${year}, ${cleanLoc})` : `(${authorText}${apudPart} ${year})`;
  }

  if (style === 'np-405') {
    const cleanLoc = loc.replace(/^p\.\s*/i, '');
    if (mode === 'narrative') {
      return cleanLoc ? `${authorText} (${year}: ${cleanLoc})` : `${authorText} (${year})`;
    }
    if (suppressAuthor) return cleanLoc ? `(${year}: ${cleanLoc})` : `(${year})`;
    return cleanLoc ? `(${authorText}${apudPart}, ${year}: ${cleanLoc})` : `(${authorText}${apudPart}, ${year})`;
  }

  // APA 7, APA 6, ABNT 2023, NP ISO 690:2024
  const formattedLoc = loc
    ? /^p\.|^pp\.|^cap\.|^sec\./i.test(loc)
      ? loc
      : `p. ${loc}`
    : '';

  if (mode === 'narrative') {
    return formattedLoc ? `${authorText} (${year}, ${formattedLoc})` : `${authorText} (${year})`;
  }
  if (suppressAuthor) {
    return formattedLoc ? `(${year}, ${formattedLoc})` : `(${year})`;
  }
  return formattedLoc
    ? `(${authorText}${apudPart}, ${year}, ${formattedLoc})`
    : `(${authorText}${apudPart}, ${year})`;
}

function formatAuthorsForReferenceList(authors: CslAuthor[], style: CitationStyleId): string {
  if (!authors || authors.length === 0) return 'Autor Desconhecido.';

  const formatSingle = (a: CslAuthor): string => {
    if (a.literal) return a.literal;
    const fam = a.family || 'Autor';
    const giv = (a.given || '').trim();
    if (style === 'apa-7' || style === 'apa-6') {
      return giv ? `${fam}, ${initialsFromGiven(giv, true)}` : fam;
    }
    if (style === 'abnt-2023' || style === 'np-iso-690-2024' || style === 'np-405') {
      return giv ? `${fam.toUpperCase()}, ${giv}` : fam.toUpperCase();
    }
    if (style === 'vancouver') {
      return giv ? `${fam} ${initialsFromGiven(giv, false)}` : fam;
    }
    if (style === 'ieee') {
      return giv ? `${initialsFromGiven(giv, true)} ${fam}` : fam;
    }
    return giv ? `${fam}, ${giv}` : fam;
  };

  if (style === 'apa-7') {
    if (authors.length === 1) return formatSingle(authors[0]);
    if (authors.length <= 20) {
      const head = authors.slice(0, -1).map(formatSingle).join(', ');
      return `${head}, & ${formatSingle(authors[authors.length - 1])}`;
    }
    const first19 = authors.slice(0, 19).map(formatSingle).join(', ');
    return `${first19}, ... ${formatSingle(authors[authors.length - 1])}`;
  }

  if (style === 'apa-6') {
    if (authors.length === 1) return formatSingle(authors[0]);
    if (authors.length <= 7) {
      const head = authors.slice(0, -1).map(formatSingle).join(', ');
      return `${head}, & ${formatSingle(authors[authors.length - 1])}`;
    }
    const first6 = authors.slice(0, 6).map(formatSingle).join(', ');
    return `${first6}, ... ${formatSingle(authors[authors.length - 1])}`;
  }

  if (style === 'abnt-2023' || style === 'np-iso-690-2024' || style === 'np-405') {
    if (authors.length <= 3) {
      return authors.map(formatSingle).join('; ');
    }
    return `${formatSingle(authors[0])} et al.`;
  }

  if (style === 'vancouver') {
    if (authors.length <= 6) {
      return authors.map(formatSingle).join(', ');
    }
    return `${authors.slice(0, 6).map(formatSingle).join(', ')}, et al`;
  }

  if (style === 'ieee') {
    if (authors.length === 1) return formatSingle(authors[0]);
    if (authors.length <= 6) {
      const head = authors.slice(0, -1).map(formatSingle).join(', ');
      return `${head}, and ${formatSingle(authors[authors.length - 1])}`;
    }
    return `${formatSingle(authors[0])} et al.`;
  }

  // Chicago
  if (authors.length === 1) return formatSingle(authors[0]);
  const head = authors.slice(0, -1).map(formatSingle).join(', ');
  return `${head}, e ${formatSingle(authors[authors.length - 1])}`;
}

/** Garante um único ponto final (evita «et al..» e «Autor Desconhecido..»). */
function endWithDot(text: string): string {
  const t = text.trimEnd();
  return t.endsWith('.') ? t : `${t}.`;
}

export function formatBibliographyEntryHtml(
  ref: CslReference,
  style: CitationStyleId,
  numericIndex = 1
): string {
  const esc = (s: string) =>
    s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const authorsStr = esc(formatAuthorsForReferenceList(ref.authors, style));
  const year = esc(ref.issuedYear || 's.d.');
  const title = esc(ref.title || 'Sem título');
  const container = ref.containerTitle ? esc(ref.containerTitle) : '';
  const place = ref.publisherPlace ? esc(ref.publisherPlace) : '';
  const pub = ref.publisher ? esc(ref.publisher) : '';
  const vol = ref.volume ? esc(ref.volume) : '';
  const issue = ref.issue ? esc(ref.issue) : '';
  const pages = ref.pages ? esc(ref.pages) : '';
  const doiLink = ref.doi
    ? `https://doi.org/${esc(ref.doi.replace(/^https?:\/\/doi\.org\//i, ''))}`
    : '';
  const url = ref.url ? esc(ref.url) : '';

  if (style === 'apa-7' || style === 'apa-6') {
    const isApa6 = style === 'apa-6';
    if (ref.type === 'article-journal') {
      const volPart = vol ? `<i>${vol}</i>` : '';
      const issuePart = issue ? `(${issue})` : '';
      const pagesPart = pages ? `, ${pages}` : '';
      const journalBlock = container ? `<i>${container}</i>${volPart ? `, ${volPart}${issuePart}` : ''}${pagesPart}.` : '';
      const linkPart = doiLink
        ? isApa6
          ? ` doi:${esc(ref.doi!.replace(/^https?:\/\/doi\.org\//i, ''))}`
          : ` ${doiLink}`
        : url
        ? isApa6
          ? ` Disponível em ${url}`
          : ` ${url}`
        : '';
      return `${authorsStr} (${year}). ${title}. ${journalBlock}${linkPart}`.trim();
    }
    // Book / Thesis / Report / Webpage (APA 7 omits publisherPlace; APA 6 keeps City: Publisher)
    const editionPart = ref.edition ? ` (${esc(ref.edition)})` : '';
    const pubBlock = isApa6 && place && pub ? `${place}: ${pub}.` : pub ? `${pub}.` : '';
    const linkPart = doiLink ? ` ${doiLink}` : url ? (isApa6 ? ` Disponível em ${url}` : ` ${url}`) : '';
    return `${authorsStr} (${year}). <i>${title}</i>${editionPart}. ${pubBlock}${linkPart}`.trim();
  }

  if (style === 'abnt-2023') {
    if (ref.type === 'article-journal') {
      const volPart = vol ? `, v. ${vol}` : '';
      const issuePart = issue ? `, n. ${issue}` : '';
      const pagesPart = pages ? `, p. ${pages}` : '';
      const doiPart = doiLink ? ` DOI: ${doiLink}.` : url ? ` Disponível em: ${url}.` : '';
      const accessPart = ref.accessedDate ? ` Acesso em: ${esc(ref.accessedDate)}.` : '';
      return `${endWithDot(authorsStr)} ${title}. <b>${container || 'Periódico'}</b>${volPart}${issuePart}${pagesPart}, ${year}.${doiPart}${accessPart}`.trim();
    }
    const edPart = ref.edition ? ` ${esc(ref.edition)}.` : '';
    const localPub = `${place || '[S.l.]'}: ${pub || '[s.n.]'}, ${year}.`;
    const linkPart = url ? ` Disponível em: ${url}.` : '';
    return `${endWithDot(authorsStr)} <b>${title}</b>.${edPart} ${localPub}${linkPart}`.trim();
  }

  if (style === 'np-iso-690-2024' || style === 'np-405') {
    if (ref.type === 'article-journal') {
      const volIssue = vol ? `, ${vol}${issue ? `(${issue})` : ''}` : '';
      const pagesPart = pages ? `, ${pages}` : '';
      const accessPart = ref.accessedDate ? ` [Consult. ${esc(ref.accessedDate)}].` : '';
      const linkPart = doiLink ? ` DOI ${doiLink}.` : url ? ` Disponível em: ${url}.` : '';
      return `${authorsStr} – ${title}. <i>${container || 'Revista'}</i>. ${year}${volIssue}${pagesPart}.${accessPart}${linkPart}`.trim();
    }
    const localPub = `${place ? `${place}: ` : ''}${pub || 's.n.'}, ${year}.`;
    const linkPart = url ? ` Disponível em: ${url}.` : '';
    return `${authorsStr} – <i>${title}</i>. ${localPub}${linkPart}`.trim();
  }

  if (style === 'vancouver') {
    if (ref.type === 'article-journal') {
      const volIssue = vol ? `;${vol}${issue ? `(${issue})` : ''}` : '';
      const pagesPart = pages ? `:${pages}` : '';
      const doiPart = doiLink ? ` doi:${esc(ref.doi!.replace(/^https?:\/\/doi\.org\//i, ''))}` : '';
      return `${numericIndex}. ${endWithDot(authorsStr)} ${title}. ${container || 'Journal'}. ${year}${volIssue}${pagesPart}.${doiPart}`.trim();
    }
    return `${numericIndex}. ${endWithDot(authorsStr)} ${title}. ${place ? `${place}: ` : ''}${pub || 'Publisher'}; ${year}.`.trim();
  }

  if (style === 'ieee') {
    if (ref.type === 'article-journal') {
      const volPart = vol ? `, vol. ${vol}` : '';
      const issuePart = issue ? `, no. ${issue}` : '';
      const pagesPart = pages ? `, pp. ${pages}` : '';
      const doiPart = doiLink ? `, doi: ${esc(ref.doi!.replace(/^https?:\/\/doi\.org\//i, ''))}` : '';
      return `[${numericIndex}] ${authorsStr}, "${title}," <i>${container || 'Journal'}</i>${volPart}${issuePart}${pagesPart}, ${year}${doiPart}.`.trim();
    }
    return `[${numericIndex}] ${authorsStr}, <i>${title}</i>. ${place ? `${place}: ` : ''}${pub || 'Publisher'}, ${year}.`.trim();
  }

  // Chicago
  if (ref.type === 'article-journal') {
    const volIssue = vol ? ` ${vol}${issue ? `, n.º ${issue}` : ''}` : '';
    const pagesPart = pages ? `: ${pages}` : '';
    return `${authorsStr}. ${year}. "${title}." <i>${container || 'Journal'}</i>${volIssue}${pagesPart}. ${doiLink}`.trim();
  }
  return `${endWithDot(authorsStr)} ${year}. <i>${title}</i>. ${place ? `${place}: ` : ''}${pub || ''}.`.trim();
}

export function formatBibliographyEntryText(
  ref: CslReference,
  style: CitationStyleId,
  numericIndex = 1
): string {
  return formatBibliographyEntryHtml(ref, style, numericIndex)
    .replace(/<[^>]+>/g, '')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&');
}

export function sortBibliography(
  refs: CslReference[],
  style: CitationStyleId,
  citedKeysOrder: string[]
): CslReference[] {
  if (style === 'vancouver' || style === 'ieee') {
    const orderMap = new Map<string, number>();
    citedKeysOrder.forEach((k, idx) => {
      if (!orderMap.has(k)) orderMap.set(k, idx);
    });
    return [...refs].sort((a, b) => {
      const ia = orderMap.has(a.citeKey) ? orderMap.get(a.citeKey)! : Number.MAX_SAFE_INTEGER;
      const ib = orderMap.has(b.citeKey) ? orderMap.get(b.citeKey)! : Number.MAX_SAFE_INTEGER;
      if (ia !== ib) return ia - ib;
      return a.citeKey.localeCompare(b.citeKey);
    });
  }

  return [...refs].sort((a, b) => {
    const fa = (a.authors[0]?.family || a.authors[0]?.literal || a.title || '').toLowerCase();
    const fb = (b.authors[0]?.family || b.authors[0]?.literal || b.title || '').toLowerCase();
    const cmp = fa.localeCompare(fb, 'pt');
    if (cmp !== 0) return cmp;
    return (a.issuedYear || '').localeCompare(b.issuedYear || '');
  });
}

export function makeCiteKey(authors: CslAuthor[], year: string, title: string): string {
  const rawFam = (authors[0]?.family || authors[0]?.literal || title.split(/\s+/)[0] || 'ref')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9]/g, '')
    .toLowerCase();
  const cleanYear = (year || 'sd').replace(/[^0-9]/g, '') || 'sd';
  return `${rawFam || 'ref'}${cleanYear}`;
}

export function extractCitedKeysFromHtml(html: string): string[] {
  const keys: string[] = [];
  const dataKeyRx = /data-cite-key=["']([^"']+)["']/gi;
  let m: RegExpExecArray | null;
  while ((m = dataKeyRx.exec(html)) !== null) {
    keys.push(m[1]);
  }
  // Also support Pandoc bracket syntax [@key] or [@key, p. 12] in plain HTML text
  const textOnly = html.replace(/<[^>]+>/g, ' ');
  const pandocRx = /\[@([a-zA-Z0-9_:-]+)/g;
  while ((m = pandocRx.exec(textOnly)) !== null) {
    keys.push(m[1]);
  }
  return keys;
}

export function validateCitations(
  docHtml: string,
  library: CslReference[]
): CitationUsageIssue[] {
  const issues: CitationUsageIssue[] = [];
  const citedKeys = extractCitedKeysFromHtml(docHtml);
  const uniqueCited = Array.from(new Set(citedKeys));
  const libMap = new Map(library.map((r) => [r.citeKey, r]));

  uniqueCited.forEach((key) => {
    if (!libMap.has(key)) {
      issues.push({
        id: `cite-missing-${key}`,
        severity: 'error',
        citeKey: key,
        title: `Citação sem referência na biblioteca: "@${key}"`,
        detail: `O texto cita "@${key}", mas esta chave não consta na Biblioteca de Referências.`,
      });
    }
  });

  library.forEach((ref) => {
    if (!uniqueCited.includes(ref.citeKey)) {
      issues.push({
        id: `cite-orphan-${ref.citeKey}`,
        severity: 'warning',
        citeKey: ref.citeKey,
        title: `Referência ainda não citada no texto: @${ref.citeKey}`,
        detail: `"${ref.title}" está na biblioteca, mas não possui citação no corpo do trabalho.`,
      });
    }
    if (!ref.issuedYear || ref.authors.length === 0 || !ref.title.trim()) {
      issues.push({
        id: `cite-incomplete-${ref.citeKey}`,
        severity: 'warning',
        citeKey: ref.citeKey,
        title: `Metadados incompletos em @${ref.citeKey}`,
        detail: 'Verifique se autor(es), ano e título completo estão preenchidos antes da entrega.',
      });
    }
    if (ref.retractedWarning) {
      issues.push({
        id: `cite-retracted-${ref.citeKey}`,
        severity: 'error',
        citeKey: ref.citeKey,
        title: `Alerta de obra retratada: @${ref.citeKey}`,
        detail: 'Esta referência está marcada com aviso de retratação científica.',
      });
    }
  });

  const apudMatches = docHtml.match(/\bapud\b/gi);
  if (apudMatches && apudMatches.length >= 3) {
    issues.push({
      id: 'cite-apud-excess',
      severity: 'info',
      title: `Uso frequente de citação indireta ("apud": ${apudMatches.length} ocorrências)`,
      detail: 'Recomenda-se consultar sempre que possível as fontes primárias em vez de encadear citações secundárias.',
    });
  }

  return issues;
}

// ============================================================================
// Parsers & Exporters (BibTeX, RIS, CSL-JSON, Crossref DOI, OpenLibrary ISBN)
// ============================================================================

function splitPersonName(name: string): CslAuthor {
  const clean = name.trim();
  if (clean.includes(',')) {
    const [fam, giv] = clean.split(',').map((s) => s.trim());
    return { family: fam, given: giv || '' };
  }
  const parts = clean.split(/\s+/);
  if (parts.length === 1) return { family: parts[0], given: '' };
  return {
    family: parts[parts.length - 1],
    given: parts.slice(0, -1).join(' '),
  };
}

export function parseBibTeX(raw: string): CslReference[] {
  const entries: CslReference[] = [];
  const entryRx = /@([a-zA-Z]+)\s*\{\s*([^,\s]+)\s*,([\s\S]*?)\n\}/g;
  // Support compact single-line or braced closing without \n
  const blocks = raw.split(/@(?=[a-zA-Z]+\s*\{)/).filter((b) => b.trim());
  if (blocks.length === 0) return entries;

  for (const block of blocks) {
    const headerMatch = /^([a-zA-Z]+)\s*\{\s*([^,]+),([\s\S]*)\}\s*$/m.exec(block.trim());
    if (!headerMatch) continue;
    const rawType = headerMatch[1].toLowerCase();
    const citeKey = headerMatch[2].trim();
    const body = headerMatch[3];

    const fields: Record<string, string> = {};
    const fieldRx = /([a-zA-Z0-9_-]+)\s*=\s*(?:\{((?:[^{}]|\{[^{}]*\})*)\}|"([^"]*)"|(\d+))/g;
    let fm: RegExpExecArray | null;
    while ((fm = fieldRx.exec(body)) !== null) {
      fields[fm[1].toLowerCase()] = (fm[2] ?? fm[3] ?? fm[4] ?? '').replace(/\s+/g, ' ').trim();
    }

    const typeMap: Record<string, CslItemType> = {
      article: 'article-journal',
      book: 'book',
      incollection: 'chapter',
      inproceedings: 'paper-conference',
      conference: 'paper-conference',
      phdthesis: 'thesis',
      mastersthesis: 'thesis',
      techreport: 'report',
      misc: 'webpage',
      online: 'webpage',
    };

    const authors = (fields.author || '')
      .split(/\s+and\s+/i)
      .filter(Boolean)
      .map(splitPersonName);

    entries.push({
      id: `ref-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      citeKey: citeKey || makeCiteKey(authors, fields.year || 'sd', fields.title || 'ref'),
      type: typeMap[rawType] || 'book',
      title: fields.title || 'Sem título',
      containerTitle: fields.journal || fields.booktitle,
      authors,
      issuedYear: fields.year || 's.d.',
      publisher: fields.publisher,
      publisherPlace: fields.address,
      volume: fields.volume,
      issue: fields.number,
      pages: fields.pages,
      edition: fields.edition,
      doi: fields.doi,
      url: fields.url,
      isbn: fields.isbn,
      addedAt: Date.now(),
    });
  }

  void entryRx;
  return entries;
}

export function exportBibTeX(refs: CslReference[]): string {
  const bibTypeMap: Record<CslItemType, string> = {
    'article-journal': 'article',
    book: 'book',
    chapter: 'incollection',
    'paper-conference': 'inproceedings',
    thesis: 'phdthesis',
    webpage: 'misc',
    report: 'techreport',
    legislation: 'misc',
  };
  return refs
    .map((r) => {
      const bType = bibTypeMap[r.type] || 'misc';
      const authorLine = r.authors
        .map((a) => (a.literal ? `{${a.literal}}` : `${a.family}, ${a.given}`.trim()))
        .join(' and ');
      const lines = [
        `@${bType}{${r.citeKey},`,
        `  title = {${r.title}},`,
        authorLine ? `  author = {${authorLine}},` : '',
        r.issuedYear ? `  year = {${r.issuedYear}},` : '',
        r.containerTitle
          ? `  ${r.type === 'article-journal' ? 'journal' : 'booktitle'} = {${r.containerTitle}},`
          : '',
        r.volume ? `  volume = {${r.volume}},` : '',
        r.issue ? `  number = {${r.issue}},` : '',
        r.pages ? `  pages = {${r.pages}},` : '',
        r.publisher ? `  publisher = {${r.publisher}},` : '',
        r.publisherPlace ? `  address = {${r.publisherPlace}},` : '',
        r.doi ? `  doi = {${r.doi}},` : '',
        r.url ? `  url = {${r.url}},` : '',
        `}`,
      ].filter(Boolean);
      return lines.join('\n');
    })
    .join('\n\n');
}

export function parseRIS(raw: string): CslReference[] {
  const records = raw.split(/\nER\s*-/).filter((r) => /TY\s*-/.test(r));
  return records.map((rec, idx) => {
    const lines = rec.split(/\r?\n/);
    let ty = 'GEN';
    let title = '';
    let containerTitle = '';
    let year = '';
    let publisher = '';
    let place = '';
    let volume = '';
    let issue = '';
    let sp = '';
    let ep = '';
    let doi = '';
    let url = '';
    const authors: CslAuthor[] = [];

    for (const line of lines) {
      const m = /^([A-Z0-9]{2})\s*-\s*(.*)$/.exec(line.trim());
      if (!m) continue;
      const [, tag, val] = m;
      if (tag === 'TY') ty = val.trim();
      else if (tag === 'TI' || tag === 'T1') title = val.trim();
      else if (tag === 'JO' || tag === 'JF' || tag === 'T2') containerTitle = val.trim();
      else if (tag === 'AU' || tag === 'A1') authors.push(splitPersonName(val));
      else if (tag === 'PY' || tag === 'Y1') year = val.slice(0, 4);
      else if (tag === 'PB') publisher = val.trim();
      else if (tag === 'CY') place = val.trim();
      else if (tag === 'VL') volume = val.trim();
      else if (tag === 'IS') issue = val.trim();
      else if (tag === 'SP') sp = val.trim();
      else if (tag === 'EP') ep = val.trim();
      else if (tag === 'DO') doi = val.trim();
      else if (tag === 'UR') url = val.trim();
    }

    const type: CslItemType =
      ty === 'JOUR'
        ? 'article-journal'
        : ty === 'BOOK'
        ? 'book'
        : ty === 'CHAP'
        ? 'chapter'
        : ty === 'CONF'
        ? 'paper-conference'
        : ty === 'THES'
        ? 'thesis'
        : 'webpage';

    return {
      id: `ref-ris-${Date.now()}-${idx}`,
      citeKey: makeCiteKey(authors, year || 'sd', title || 'ris'),
      type,
      title: title || 'Sem título',
      containerTitle: containerTitle || undefined,
      authors,
      issuedYear: year || 's.d.',
      publisher: publisher || undefined,
      publisherPlace: place || undefined,
      volume: volume || undefined,
      issue: issue || undefined,
      pages: sp && ep ? `${sp}–${ep}` : sp || undefined,
      doi: doi || undefined,
      url: url || undefined,
      addedAt: Date.now(),
    };
  });
}

export function exportRIS(refs: CslReference[]): string {
  const risMap: Record<CslItemType, string> = {
    'article-journal': 'JOUR',
    book: 'BOOK',
    chapter: 'CHAP',
    'paper-conference': 'CONF',
    thesis: 'THES',
    webpage: 'ELEC',
    report: 'RPRT',
    legislation: 'STAT',
  };
  return refs
    .map((r) => {
      const lines = [
        `TY  - ${risMap[r.type] || 'GEN'}`,
        `TI  - ${r.title}`,
        ...r.authors.map((a) => `AU  - ${a.literal || `${a.family}, ${a.given}`.trim()}`),
        r.issuedYear ? `PY  - ${r.issuedYear}` : '',
        r.containerTitle ? `JO  - ${r.containerTitle}` : '',
        r.volume ? `VL  - ${r.volume}` : '',
        r.issue ? `IS  - ${r.issue}` : '',
        r.publisher ? `PB  - ${r.publisher}` : '',
        r.publisherPlace ? `CY  - ${r.publisherPlace}` : '',
        r.doi ? `DO  - ${r.doi}` : '',
        r.url ? `UR  - ${r.url}` : '',
        `ER  -`,
      ].filter(Boolean);
      return lines.join('\n');
    })
    .join('\n\n');
}

export async function fetchCrossrefByDoi(rawDoi: string): Promise<CslReference | null> {
  const cleanDoi = rawDoi.trim().replace(/^https?:\/\/(dx\.)?doi\.org\//i, '');
  if (!cleanDoi) return null;
  try {
    const res = await fetch(`https://api.crossref.org/works/${encodeURIComponent(cleanDoi)}`);
    if (!res.ok) return null;
    const json = await res.json();
    const w = json?.message;
    if (!w) return null;

    const authors: CslAuthor[] = Array.isArray(w.author)
      ? w.author.map((a: { family?: string; given?: string; name?: string }) => ({
          family: a.family || a.name || 'Autor',
          given: a.given || '',
          literal: !a.family && a.name ? a.name : undefined,
        }))
      : [];

    const yearParts =
      w['published-print']?.['date-parts']?.[0] ||
      w['published-online']?.['date-parts']?.[0] ||
      w.issued?.['date-parts']?.[0];
    const year = yearParts?.[0] ? String(yearParts[0]) : 's.d.';
    const title = Array.isArray(w.title) ? w.title[0] : w.title || 'Sem título';
    const containerTitle = Array.isArray(w['container-title']) ? w['container-title'][0] : '';

    return {
      id: `ref-doi-${Date.now()}`,
      citeKey: makeCiteKey(authors, year, title),
      type: w.type === 'book' || w.type === 'monograph' ? 'book' : 'article-journal',
      title,
      containerTitle: containerTitle || undefined,
      authors,
      issuedYear: year,
      publisher: w.publisher || undefined,
      volume: w.volume || undefined,
      issue: w.issue || undefined,
      pages: w.page || undefined,
      doi: cleanDoi,
      url: w.URL || `https://doi.org/${cleanDoi}`,
      addedAt: Date.now(),
    };
  } catch {
    return null;
  }
}

export async function fetchOpenLibraryByIsbn(rawIsbn: string): Promise<CslReference | null> {
  const cleanIsbn = rawIsbn.replace(/[^0-9Xx]/g, '');
  if (!cleanIsbn) return null;
  try {
    const key = `ISBN:${cleanIsbn}`;
    const res = await fetch(
      `https://openlibrary.org/api/books?bibkeys=${encodeURIComponent(key)}&format=json&jscmd=data`
    );
    if (!res.ok) return null;
    const data = await res.json();
    const book = data?.[key];
    if (!book) return null;

    const authors: CslAuthor[] = Array.isArray(book.authors)
      ? book.authors.map((a: { name?: string }) => splitPersonName(a.name || 'Autor'))
      : [];
    const yearMatch = /\d{4}/.exec(book.publish_date || '');
    const year = yearMatch ? yearMatch[0] : 's.d.';
    const title = book.title || 'Sem título';

    return {
      id: `ref-isbn-${Date.now()}`,
      citeKey: makeCiteKey(authors, year, title),
      type: 'book',
      title,
      authors,
      issuedYear: year,
      publisher: book.publishers?.[0]?.name || undefined,
      publisherPlace: book.publish_places?.[0]?.name || undefined,
      isbn: cleanIsbn,
      url: book.url || undefined,
      addedAt: Date.now(),
    };
  } catch {
    return null;
  }
}
