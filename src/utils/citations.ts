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
  const amp =
    mode === 'parenthetical' && (style === 'apa-7' || style === 'apa-6' || style === 'np-405')
      ? '&'
      : style === 'abnt-2023' || style === 'np-iso-690-2024'
      ? mode === 'parenthetical'
        ? ';'
        : 'e'
      : style === 'harvard' || style === 'mla'
      ? mode === 'parenthetical'
        ? 'and'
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
  if (style === 'apa-7' || style === 'harvard' || style === 'mla') {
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

export function normalizeCitationLocator(raw?: string): string {
  const clean = (raw || '').trim();
  if (!clean) return '';

  if (/^(cap\.|sec\.|secc?\.|§|f\.|fls?\.|par\.|fig\.|tab\.|n\.|v\.|vol\.)/i.test(clean)) {
    return clean;
  }

  const stripped = clean.replace(/^(?:pp?|p[áa]gs?)\.?\s*/i, '').trim();
  if (!stripped) return '';

  const rangeMatch = stripped.match(/^([ivxlcdm\d]+)\s*(?:-|–|—|\ba\b)\s*([ivxlcdm\d]+)$/i);
  if (rangeMatch) {
    return `pp. ${rangeMatch[1]}–${rangeMatch[2]}`;
  }
  if (/^[ivxlcdm\d]+\s*(?:,|;)\s*[ivxlcdm\d]+(?:\s*(?:,|;|-|–)\s*[ivxlcdm\d]+)*$/i.test(stripped)) {
    return `pp. ${stripped.replace(/\s*,\s*/g, ', ')}`;
  }

  if (/^(?:\d+|[ivxlcdm]+)$/i.test(stripped)) {
    return `p. ${stripped}`;
  }

  return clean;
}

export function formatInlineCitation(
  ref: CslReference,
  opts: FormatCitationOptions
): string {
  const { style, mode, locator, numericIndex = 1, suppressAuthor, apudAuthor, firstMention = true } = opts;
  const year = ref.issuedYear || 's.d.';
  const loc = normalizeCitationLocator(locator);

  if (style === 'vancouver') {
    const base = loc ? `(${numericIndex}, ${loc})` : `(${numericIndex})`;
    if (mode === 'narrative') {
      const surname = formatAuthorsInline(ref.authors, 'apa-7', 'narrative', firstMention);
      return `${surname} ${base}`;
    }
    return base;
  }

  if (style === 'ieee') {
    const bracket = loc ? `[${numericIndex}, ${loc}]` : `[${numericIndex}]`;
    return mode === 'narrative' ? `em ${bracket}` : bracket;
  }

  const authorText = formatAuthorsInline(ref.authors, style, mode, firstMention);
  const apudPart = apudAuthor ? ` apud ${apudAuthor}` : '';

  if (style === 'mla') {
    const cleanLoc = loc.replace(/^pp?\.\s*/i, '');
    if (mode === 'narrative') {
      return cleanLoc ? `${authorText} (${cleanLoc})` : `${authorText}`;
    }
    if (suppressAuthor) return cleanLoc ? `(${cleanLoc})` : `(${year})`;
    return cleanLoc ? `(${authorText}${apudPart} ${cleanLoc})` : `(${authorText}${apudPart})`;
  }

  if (style === 'chicago') {
    const cleanLoc = loc.replace(/^pp?\.\s*/i, '');
    if (mode === 'narrative') {
      return cleanLoc ? `${authorText} (${year}, ${cleanLoc})` : `${authorText} (${year})`;
    }
    if (suppressAuthor) return cleanLoc ? `(${year}, ${cleanLoc})` : `(${year})`;
    return cleanLoc ? `(${authorText}${apudPart} ${year}, ${cleanLoc})` : `(${authorText}${apudPart} ${year})`;
  }

  if (style === 'np-405') {
    const cleanLoc = loc.replace(/^pp?\.\s*/i, '');
    if (mode === 'narrative') {
      return cleanLoc ? `${authorText} (${year}: ${cleanLoc})` : `${authorText} (${year})`;
    }
    if (suppressAuthor) return cleanLoc ? `(${year}: ${cleanLoc})` : `(${year})`;
    return cleanLoc ? `(${authorText}${apudPart}, ${year}: ${cleanLoc})` : `(${authorText}${apudPart}, ${year})`;
  }

  // APA 7, APA 6, ABNT 2023, NP ISO 690:2024, Harvard
  if (mode === 'narrative') {
    return loc ? `${authorText} (${year}, ${loc})` : `${authorText} (${year})`;
  }
  if (suppressAuthor) {
    return loc ? `(${year}, ${loc})` : `(${year})`;
  }
  return loc
    ? `(${authorText}${apudPart}, ${year}, ${loc})`
    : `(${authorText}${apudPart}, ${year})`;
}

function formatAuthorsForReferenceList(authors: CslAuthor[], style: CitationStyleId): string {
  if (!authors || authors.length === 0) return 'Autor Desconhecido.';

  const formatSingle = (a: CslAuthor): string => {
    if (a.literal) return a.literal;
    const fam = a.family || 'Autor';
    const giv = (a.given || '').trim();
    if (style === 'apa-7' || style === 'apa-6' || style === 'harvard') {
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

  if (style === 'harvard') {
    if (authors.length === 1) return formatSingle(authors[0]);
    if (authors.length <= 3) {
      const head = authors.slice(0, -1).map(formatSingle).join(', ');
      return `${head} and ${formatSingle(authors[authors.length - 1])}`;
    }
    return `${formatSingle(authors[0])} et al.`;
  }

  if (style === 'mla') {
    const first = authors[0];
    const firstStr = first.literal
      ? first.literal
      : first.given
      ? `${first.family}, ${first.given}`
      : first.family;
    if (authors.length === 1) return firstStr;
    if (authors.length === 2) {
      const second = authors[1];
      const secondStr = second.literal
        ? second.literal
        : second.given
        ? `${second.given} ${second.family}`
        : second.family;
      return `${firstStr}, and ${secondStr}`;
    }
    return `${firstStr}, et al.`;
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
    if (authors.length === 2) {
      return `${formatSingle(authors[0])} and ${formatSingle(authors[1])}`;
    }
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
  const stripTrailingDot = (s: string) => s.replace(/\.+$/, '').trim();
  const cleanDoiId = ref.doi ? esc(ref.doi.replace(/^https?:\/\/doi\.org\//i, '')) : '';

  const authorsStr = esc(formatAuthorsForReferenceList(ref.authors, style));
  const year = esc(ref.issuedYear || 's.d.');
  const title = esc(stripTrailingDot(ref.title || 'Sem título'));
  const container = ref.containerTitle ? esc(ref.containerTitle) : '';
  const editors = ref.editors ? esc(ref.editors) : '';
  const section = ref.section ? esc(ref.section) : '';
  const place = ref.publisherPlace ? esc(ref.publisherPlace) : '';
  const pub = ref.publisher ? esc(ref.publisher) : '';
  const vol = ref.volume ? esc(ref.volume) : '';
  const issue = ref.issue ? esc(ref.issue) : '';
  const pages = ref.pages ? esc(ref.pages) : '';
  const edClean = ref.edition ? esc(stripTrailingDot(ref.edition)) : '';
  const doiLink = cleanDoiId ? `https://doi.org/${cleanDoiId}` : '';
  const url = ref.url ? esc(ref.url) : '';
  const accessed = ref.accessedDate ? esc(ref.accessedDate) : '';
  const type = ref.type || 'book';

  const isPeriodical =
    type === 'article-journal' || type === 'article-newspaper' || type === 'article-magazine';
  const isPartOfBook = type === 'chapter' || type === 'entry-encyclopedia';

  // Helper labels per work type for rich scholarly metadata
  const containerFallback =
    type === 'article-newspaper'
      ? 'Jornal'
      : type === 'article-magazine'
      ? 'Revista'
      : type === 'entry-encyclopedia'
      ? 'Enciclopédia'
      : type === 'paper-conference'
      ? 'Anais do Congresso'
      : type === 'preprint'
      ? 'Repositório de Preprints'
      : type === 'legislation'
      ? 'Diário Oficial'
      : 'Periódico';

  const normalizeHtmlDots = (html: string) =>
    html
      .replace(/<\/i>\.\.(?!\.)/g, '</i>.')
      .replace(/<\/b>\.\.(?!\.)/g, '</b>.')
      .replace(/(^|[^.])\.\.(?!\.)/g, '$1.')
      .replace(/\s{2,}/g, ' ')
      .trim();

  if (style === 'apa-7' || style === 'apa-6') {
    const isApa6 = style === 'apa-6';
    const linkPart = doiLink
      ? isApa6
        ? ` doi:${cleanDoiId}`
        : ` ${doiLink}`
      : url
      ? isApa6
        ? ` Disponível em ${url}`
        : ` ${url}`
      : '';

    if (isPeriodical) {
      const volPart = vol ? `<i>${vol}</i>` : '';
      const issuePart = issue ? `(${issue})` : '';
      const pagesPart = pages ? `, ${pages}` : '';
      const dateExtra =
        (type === 'article-newspaper' || type === 'article-magazine') && edClean
          ? `${year}, ${edClean}`
          : year;
      const journalName = container || (type === 'article-journal' ? '' : containerFallback);
      const secPart = section ? ` (${section})` : '';
      const journalBlock = journalName
        ? `<i>${journalName}</i>${secPart}${volPart ? `, ${volPart}${issuePart}` : issue ? `, ${issue}` : ''}${pagesPart}.`
        : '';
      return normalizeHtmlDots(
        `${authorsStr} (${dateExtra}). ${title}. ${journalBlock}${linkPart}`
      );
    }

    if (isPartOfBook || type === 'paper-conference') {
      const edBook = editors ? `${editors}, ` : '';
      const containerName = container || containerFallback;
      const detailParts = [edClean, pages ? `pp. ${pages}` : ''].filter(Boolean).join(', ');
      const detailParens = detailParts ? ` (${detailParts})` : '';
      const pubBlock = isApa6 && place && pub ? `${place}: ${pub}.` : pub ? `${pub}.` : '';
      return normalizeHtmlDots(
        `${authorsStr} (${year}). ${title}. Em ${edBook}<i>${containerName}</i>${detailParens}. ${pubBlock}${linkPart}`
      );
    }

    const typeBracket =
      type === 'thesis'
        ? ` [${edClean || 'Dissertação ou Tese'}${pub ? `, ${pub}` : ''}]`
        : type === 'software'
        ? ` [${edClean || 'Software'}]`
        : type === 'motion_picture'
        ? ` [${edClean || 'Audiovisual'}]`
        : type === 'preprint'
        ? ` [Preprint${container ? ` · ${container}` : ''}]`
        : type === 'report' && issue
        ? ` (Relatório n.º ${issue})`
        : type === 'patent' && issue
        ? ` (Patente n.º ${issue})`
        : type === 'legislation' && issue
        ? ` (${issue})`
        : type === 'interview'
        ? ` [${edClean || 'Entrevista'}]`
        : '';

    const editionPart =
      edClean && !['thesis', 'software', 'motion_picture', 'interview'].includes(type)
        ? ` (${edClean})`
        : '';
    const extraContainer =
      (type === 'webpage' || type === 'legislation' || type === 'motion_picture' || type === 'interview') &&
      container
        ? ` ${container}.`
        : '';
    const pubBlock = isApa6 && place && pub ? `${place}: ${pub}.` : pub ? `${pub}.` : '';
    return normalizeHtmlDots(
      `${authorsStr} (${year}). <i>${title}</i>${editionPart}${typeBracket}.${extraContainer} ${pubBlock}${linkPart}`
    );
  }

  if (style === 'abnt-2023') {
    const volPart = vol ? `, v. ${vol}` : '';
    const issuePart = issue ? `, n. ${issue}` : '';
    const pagesPart = pages ? `, p. ${pages}` : '';
    const doiPart = doiLink ? ` DOI: ${doiLink}.` : '';
    const urlPart = !doiLink && url ? ` Disponível em: ${url}.` : doiLink && url ? ` Disponível em: ${url}.` : '';
    const accessPart = accessed ? ` Acesso em: ${accessed}.` : '';

    if (isPeriodical) {
      const containerTitle = container || containerFallback;
      const secPart = section ? `, ${section}` : '';
      const placePart = type !== 'article-journal' && place ? `, ${place}` : '';
      const dateStr =
        type !== 'article-journal' && edClean ? `${edClean}, ${year}` : year;
      return normalizeHtmlDots(
        `${endWithDot(authorsStr)} ${title}. <b>${containerTitle}</b>${placePart}${secPart}${volPart}${issuePart}${pagesPart}, ${dateStr}.${doiPart}${urlPart}${accessPart}`
      );
    }

    if (isPartOfBook || type === 'paper-conference') {
      const containerTitle = container || containerFallback;
      const orgPart = editors ? `${editors}. ` : '';
      const edPart = edClean ? ` ${edClean}.` : '';
      const localPub = `${place || '[S.l.]'}: ${pub || '[s.n.]'}, ${year}.`;
      return normalizeHtmlDots(
        `${endWithDot(authorsStr)} ${title}. Em: ${orgPart}<b>${containerTitle}</b>.${edPart} ${localPub}${pagesPart ? ` ${pagesPart.replace(/^,\s*/, '')}.` : ''}${doiPart}${urlPart}${accessPart}`
      );
    }

    if (type === 'thesis') {
      const degreeStr = edClean || 'Dissertação / Tese';
      return normalizeHtmlDots(
        `${endWithDot(authorsStr)} <b>${title}</b>. ${year}. ${degreeStr} – ${pub || 'Instituição'}, ${place || '[S.l.]'}, ${year}.${urlPart}${accessPart}`
      );
    }

    if (type === 'webpage' || type === 'legislation' || type === 'software' || type === 'motion_picture' || type === 'interview' || type === 'preprint' || type === 'patent' || type === 'report') {
      const kindTag =
        type === 'software'
          ? ` ${edClean || '[Software]'}.`
          : type === 'patent' && issue
          ? ` Patente n.º ${issue}.`
          : type === 'report' && issue
          ? ` Relatório ${issue}.`
          : type === 'preprint' && issue
          ? ` Preprint ${issue}.`
          : type === 'legislation' && issue
          ? ` ${issue}.`
          : edClean
          ? ` ${edClean}.`
          : '';
      const contStr = container ? ` <b>${container}</b>,` : '';
      const localPub = place || pub ? ` ${place ? `${place}: ` : ''}${pub || ''},` : '';
      return normalizeHtmlDots(
        `${endWithDot(authorsStr)} <b>${title}</b>.${kindTag}${contStr}${localPub} ${year}.${doiPart}${urlPart}${accessPart}`
      );
    }

    const edPart = edClean ? ` ${edClean}.` : '';
    const localPub = `${place || '[S.l.]'}: ${pub || '[s.n.]'}, ${year}.`;
    const linkPart = doiPart || (url ? ` Disponível em: ${url}.` : '');
    return normalizeHtmlDots(
      `${endWithDot(authorsStr)} <b>${title}</b>.${edPart} ${localPub}${linkPart}${accessPart}`
    );
  }

  if (style === 'np-iso-690-2024' || style === 'np-405') {
    const accessPart = accessed ? ` [Consult. ${accessed}].` : '';
    const linkPart = doiLink ? ` DOI ${doiLink}.` : url ? ` Disponível em: ${url}.` : '';
    if (isPeriodical) {
      const volIssue = vol ? `, ${vol}${issue ? `(${issue})` : ''}` : issue ? `, (${issue})` : '';
      const pagesPart = pages ? `, ${pages}` : '';
      const secPart = section ? ` (${section})` : '';
      return normalizeHtmlDots(
        `${authorsStr} – ${title}. <i>${container || containerFallback}</i>${secPart}. ${edClean || year}${volIssue}${pagesPart}.${accessPart}${linkPart}`
      );
    }
    if (isPartOfBook || type === 'paper-conference') {
      const orgPart = editors ? `${editors} – ` : '';
      const pagesPart = pages ? `, p. ${pages}` : '';
      const localPub = `${place ? `${place}: ` : ''}${pub || 's.n.'}, ${year}`;
      return normalizeHtmlDots(
        `${authorsStr} – ${title}. Em: ${orgPart}<i>${container || containerFallback}</i>. ${localPub}${pagesPart}.${accessPart}${linkPart}`
      );
    }
    const extraMeta = edClean ? ` (${edClean})` : issue ? ` (${issue})` : '';
    const localPub = `${place ? `${place}: ` : ''}${pub || container || 's.n.'}, ${year}.`;
    return normalizeHtmlDots(
      `${authorsStr} – <i>${title}</i>${extraMeta}. ${localPub}${accessPart}${linkPart}`
    );
  }

  if (style === 'vancouver') {
    const doiPart = cleanDoiId ? ` doi:${cleanDoiId}` : url ? ` Available from: ${url}` : '';
    if (isPeriodical) {
      const volIssue = vol ? `;${vol}${issue ? `(${issue})` : ''}` : '';
      const pagesPart = pages ? `:${pages}` : '';
      return normalizeHtmlDots(
        `${numericIndex}. ${endWithDot(authorsStr)} ${title}. ${container || containerFallback}. ${year}${volIssue}${pagesPart}.${doiPart}`
      );
    }
    if (isPartOfBook || type === 'paper-conference') {
      return normalizeHtmlDots(
        `${numericIndex}. ${endWithDot(authorsStr)} ${title}. In: ${editors ? `${editors}, ` : ''}${container || containerFallback}. ${place ? `${place}: ` : ''}${pub || 'Publisher'}; ${year}${pages ? `. p. ${pages}` : ''}.${doiPart}`
      );
    }
    return normalizeHtmlDots(
      `${numericIndex}. ${endWithDot(authorsStr)} ${title}${edClean ? ` [${edClean}]` : ''}. ${place ? `${place}: ` : ''}${pub || container || 'Publisher'}; ${year}.${doiPart}`
    );
  }

  if (style === 'ieee') {
    const doiPart = cleanDoiId ? `, doi: ${cleanDoiId}` : url ? `, [Online]. Available: ${url}` : '';
    if (isPeriodical) {
      const volPart = vol ? `, vol. ${vol}` : '';
      const issuePart = issue ? `, no. ${issue}` : '';
      const pagesPart = pages ? `, pp. ${pages}` : '';
      return normalizeHtmlDots(
        `[${numericIndex}] ${authorsStr}, "${title}," <i>${container || containerFallback}</i>${volPart}${issuePart}${pagesPart}, ${edClean || year}${doiPart}.`
      );
    }
    if (isPartOfBook || type === 'paper-conference') {
      const pagesPart = pages ? `, pp. ${pages}` : '';
      return normalizeHtmlDots(
        `[${numericIndex}] ${authorsStr}, "${title}," in <i>${container || containerFallback}</i>${place ? `, ${place}` : ''}${pub ? `: ${pub}` : ''}, ${year}${pagesPart}${doiPart}.`
      );
    }
    return normalizeHtmlDots(
      `[${numericIndex}] ${authorsStr}, <i>${title}</i>${edClean ? `, ${edClean}` : ''}. ${place ? `${place}: ` : ''}${pub || container || 'Publisher'}, ${year}${doiPart}.`
    );
  }

  if (style === 'harvard') {
    const linkPart = doiLink
      ? ` Available at: ${doiLink}`
      : url
      ? ` Available at: ${url}${accessed ? ` (Accessed: ${accessed})` : ''}`
      : '';
    if (isPeriodical) {
      const volIssue = vol ? `, ${vol}${issue ? `(${issue})` : ''}` : issue ? `, (${issue})` : '';
      const pagesPart = pages ? `, pp. ${pages}` : '';
      const dateOrIssue = type !== 'article-journal' && edClean ? `, ${edClean}` : '';
      return normalizeHtmlDots(
        `${authorsStr} (${year}) '${title}', <i>${container || containerFallback}</i>${dateOrIssue}${volIssue}${pagesPart}.${linkPart}`
      );
    }
    if (isPartOfBook || type === 'paper-conference') {
      const orgPart = editors ? `${editors} ` : '';
      const pagesPart = pages ? `, pp. ${pages}` : '';
      const pubPart = `${place ? `${place}: ` : ''}${pub || 'Publisher'}`;
      return normalizeHtmlDots(
        `${authorsStr} (${year}) '${title}', in ${orgPart}<i>${container || containerFallback}</i>. ${pubPart}${pagesPart}.${linkPart}`
      );
    }
    const editionPart = edClean ? ` ${edClean}.` : '';
    const pubPart = `${place ? `${place}: ` : ''}${pub || container || 'Publisher'}.`;
    return normalizeHtmlDots(
      `${authorsStr} (${year}) <i>${title}</i>.${editionPart} ${pubPart}${linkPart}`
    );
  }

  if (style === 'mla') {
    const linkPart = doiLink ? `, ${doiLink}` : url ? `, ${url}` : '';
    const accessPart = accessed ? ` Accessed ${accessed}.` : '';
    if (isPeriodical) {
      const volPart = vol ? `, vol. ${vol}` : '';
      const issuePart = issue ? `, no. ${issue}` : '';
      const pagesPart = pages ? `, pp. ${pages}` : '';
      return normalizeHtmlDots(
        `${endWithDot(authorsStr)} "${title}." <i>${container || containerFallback}</i>${volPart}${issuePart}, ${edClean || year}${pagesPart}${linkPart}.${accessPart}`
      );
    }
    if (isPartOfBook || type === 'paper-conference') {
      const orgPart = editors ? `, edited by ${editors}` : '';
      const pubPart = pub ? `, ${pub}` : '';
      const pagesPart = pages ? `, pp. ${pages}` : '';
      return normalizeHtmlDots(
        `${endWithDot(authorsStr)} "${title}." <i>${container || containerFallback}</i>${orgPart}${pubPart}, ${year}${pagesPart}${linkPart}.${accessPart}`
      );
    }
    const contPart = container ? `<i>${container}</i>, ` : '';
    const pubPart = pub ? `${pub}, ` : '';
    return normalizeHtmlDots(
      `${endWithDot(authorsStr)} <i>${title}</i>. ${contPart}${pubPart}${year}${linkPart}.${accessPart}`
    );
  }

  // Chicago
  if (isPeriodical) {
    const volIssue = vol ? ` ${vol}${issue ? `, n.º ${issue}` : ''}` : '';
    const pagesPart = pages ? `: ${pages}` : '';
    const linkPart = doiLink ? ` ${doiLink}` : url ? ` ${url}` : '';
    return normalizeHtmlDots(
      `${endWithDot(authorsStr)} ${year}. "${title}." <i>${container || containerFallback}</i>${edClean ? `, ${edClean}` : ''}${volIssue}${pagesPart}.${linkPart}`
    );
  }
  if (isPartOfBook || type === 'paper-conference') {
    return normalizeHtmlDots(
      `${endWithDot(authorsStr)} ${year}. "${title}." Em <i>${container || containerFallback}</i>${editors ? `, org. ${editors}` : ''}${pages ? `, ${pages}` : ''}. ${place ? `${place}: ` : ''}${pub || ''}.${doiLink ? ` ${doiLink}` : url ? ` ${url}` : ''}`
    );
  }
  return normalizeHtmlDots(
    `${endWithDot(authorsStr)} ${year}. <i>${title}</i>. ${place ? `${place}: ` : ''}${pub || container || ''}.${doiLink ? ` ${doiLink}` : url ? ` ${url}` : ''}`
  );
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

export function ensureUniqueCiteKey(
  rawKey: string,
  existingRefs: CslReference[],
  ignoreRefId?: string
): string {
  const clean = (rawKey || 'ref').trim().replace(/[^a-zA-Z0-9_:-]/g, '') || 'ref';
  const taken = new Set(
    existingRefs.filter((r) => r.id !== ignoreRefId).map((r) => r.citeKey)
  );
  if (!taken.has(clean)) return clean;
  const letters = 'abcdefghijklmnopqrstuvwxyz';
  for (const ch of letters) {
    const candidate = `${clean}${ch}`;
    if (!taken.has(candidate)) return candidate;
  }
  let idx = 2;
  while (taken.has(`${clean}${idx}`)) idx += 1;
  return `${clean}${idx}`;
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
    const allowsNoPersonalAuthor =
      ref.type === 'article-newspaper' ||
      ref.type === 'entry-encyclopedia' ||
      ref.type === 'legislation' ||
      ref.type === 'webpage';
    if (!ref.issuedYear || (!allowsNoPersonalAuthor && ref.authors.length === 0) || !ref.title.trim()) {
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

  const missingPageDirectQuotes = findDirectQuotesMissingPages(docHtml);
  missingPageDirectQuotes.forEach((entry, idx) => {
    issues.push({
      id: `cite-direct-no-page-${entry.citeKey}-${idx}`,
      severity: 'warning',
      citeKey: entry.citeKey,
      title:
        entry.kind === 'long'
          ? `Citação longa sem página: @${entry.citeKey}`
          : `Citação direta sem página: @${entry.citeKey}`,
      detail:
        'Citações diretas (curtas entre aspas ou longas em bloco recuado) exigem indicação de página ou intervalo (ex.: p. 42 ou pp. 42–45). Clique na citação no texto para adicionar.',
    });
  });

  const dupGroups = findLibraryDuplicateGroups(library);
  dupGroups.forEach((group) => {
    group.duplicates.forEach((dup) => {
      issues.push({
        id: `cite-dup-${dup.ref.id}`,
        severity: 'warning',
        citeKey: dup.ref.citeKey,
        title: `Referência duplicada: @${dup.ref.citeKey} (= @${group.primary.citeKey})`,
        detail:
          dup.reason === 'doi'
            ? 'Mesmo DOI encontrado em dois registos da biblioteca. Pode fundi-los automaticamente sem perder citações no texto.'
            : dup.reason === 'isbn'
            ? 'Mesmo ISBN encontrado em dois registos da biblioteca. Pode fundi-los automaticamente sem perder citações no texto.'
            : 'Título e autor/ano equivalentes encontrados em dois registos da biblioteca. Pode fundi-los automaticamente.',
      });
    });
  });

  return issues;
}

export function findDirectQuotesMissingPages(
  docHtml: string
): Array<{ citeKey: string; kind: 'short' | 'long' }> {
  const results: Array<{ citeKey: string; kind: 'short' | 'long' }> = [];
  const seen = new Set<string>();
  const citeSpanRx = /<span\b([^>]*\bdata-type=["']citation["'][^>]*)>[\s\S]*?<\/span>/gi;

  const parseCiteAttrs = (attrs: string): { citeKey: string; hasLocator: boolean } | null => {
    const keyMatch = attrs.match(/\bdata-cite-key=["']([^"']+)["']/i);
    if (!keyMatch) return null;
    const locMatch = attrs.match(/\bdata-locator=["']([^"']*)["']/i);
    return {
      citeKey: keyMatch[1],
      hasLocator: Boolean(locMatch && locMatch[1].trim().length > 0),
    };
  };

  // 1) Blockquotes (long direct quotations)
  const blockquoteRx = /<blockquote\b[^>]*>([\s\S]*?)<\/blockquote>/gi;
  let bqMatch: RegExpExecArray | null;
  while ((bqMatch = blockquoteRx.exec(docHtml)) !== null) {
    const body = bqMatch[1];
    let spanMatch: RegExpExecArray | null;
    citeSpanRx.lastIndex = 0;
    while ((spanMatch = citeSpanRx.exec(body)) !== null) {
      const parsed = parseCiteAttrs(spanMatch[1]);
      if (parsed && !parsed.hasLocator) {
        const dedupKey = `long:${parsed.citeKey}`;
        if (!seen.has(dedupKey)) {
          seen.add(dedupKey);
          results.push({ citeKey: parsed.citeKey, kind: 'long' });
        }
      }
    }
  }

  // 2) Short direct quotes inside quotation marks outside blockquotes
  const withoutBlockquotes = docHtml.replace(/<blockquote\b[^>]*>[\s\S]*?<\/blockquote>/gi, ' ');
  const tokenized = withoutBlockquotes
    .replace(citeSpanRx, (_m, attrs: string) => {
      const parsed = parseCiteAttrs(attrs);
      if (!parsed) return ' ';
      return ` __CITE(${parsed.citeKey}|${parsed.hasLocator ? 1 : 0})__ `;
    })
    .replace(/<[^>]+>/g, ' ')
    .replace(/&quot;/g, '"')
    .replace(/&ldquo;/g, '“')
    .replace(/&rdquo;/g, '”')
    .replace(/&laquo;/g, '«')
    .replace(/&raquo;/g, '»');

  const quoteWithCiteRx =
    /(?:"[^"\n]{8,}"|“[^”\n]{8,}”|«[^»\n]{8,}»)\s*[.,;:]?\s*__CITE\(([a-zA-Z0-9_:-]+)\|0\)__/g;
  let qMatch: RegExpExecArray | null;
  while ((qMatch = quoteWithCiteRx.exec(tokenized)) !== null) {
    const citeKey = qMatch[1];
    const dedupKey = `short:${citeKey}`;
    if (!seen.has(dedupKey)) {
      seen.add(dedupKey);
      results.push({ citeKey, kind: 'short' });
    }
  }

  return results;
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
      newspaper: 'article-newspaper',
      magazine: 'article-magazine',
      periodical: 'article-magazine',
      book: 'book',
      incollection: 'chapter',
      inbook: 'chapter',
      inreference: 'entry-encyclopedia',
      inproceedings: 'paper-conference',
      conference: 'paper-conference',
      phdthesis: 'thesis',
      mastersthesis: 'thesis',
      techreport: 'report',
      report: 'report',
      unpublished: 'preprint',
      patent: 'patent',
      software: 'software',
      dataset: 'software',
      legislation: 'legislation',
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
      containerTitle: fields.journal || fields.booktitle || fields.journaltitle,
      editors: fields.editor || undefined,
      authors,
      issuedYear: fields.year || 's.d.',
      publisher: fields.publisher || fields.institution || fields.school,
      publisherPlace: fields.address || fields.location,
      volume: fields.volume,
      issue: fields.number,
      pages: fields.pages,
      edition: fields.edition || fields.version,
      doi: fields.doi,
      url: fields.url,
      accessedDate: fields.urldate,
      isbn: fields.isbn,
      addedAt: Date.now(),
    });
  }

  return entries;
}

export function exportBibTeX(refs: CslReference[]): string {
  const bibTypeMap: Record<CslItemType, string> = {
    'article-journal': 'article',
    'article-newspaper': 'article',
    'article-magazine': 'article',
    book: 'book',
    chapter: 'incollection',
    'entry-encyclopedia': 'inreference',
    'paper-conference': 'inproceedings',
    thesis: 'phdthesis',
    report: 'techreport',
    preprint: 'unpublished',
    webpage: 'misc',
    legislation: 'misc',
    patent: 'patent',
    software: 'software',
    motion_picture: 'misc',
    interview: 'misc',
  };
  return refs
    .map((r) => {
      const bType = bibTypeMap[r.type] || 'misc';
      const authorLine = r.authors
        .map((a) => (a.literal ? `{${a.literal}}` : `${a.family}, ${a.given}`.trim()))
        .join(' and ');
      const isJournalField =
        r.type === 'article-journal' ||
        r.type === 'article-newspaper' ||
        r.type === 'article-magazine';
      const lines = [
        `@${bType}{${r.citeKey},`,
        `  title = {${r.title}},`,
        authorLine ? `  author = {${authorLine}},` : '',
        r.issuedYear ? `  year = {${r.issuedYear}},` : '',
        r.containerTitle
          ? `  ${isJournalField ? 'journal' : 'booktitle'} = {${r.containerTitle}},`
          : '',
        r.editors ? `  editor = {${r.editors}},` : '',
        r.volume ? `  volume = {${r.volume}},` : '',
        r.issue ? `  number = {${r.issue}},` : '',
        r.pages ? `  pages = {${r.pages}},` : '',
        r.edition ? `  edition = {${r.edition}},` : '',
        r.publisher ? `  publisher = {${r.publisher}},` : '',
        r.publisherPlace ? `  address = {${r.publisherPlace}},` : '',
        r.isbn ? `  isbn = {${r.isbn}},` : '',
        r.doi ? `  doi = {${r.doi}},` : '',
        r.url ? `  url = {${r.url}},` : '',
        r.accessedDate ? `  urldate = {${r.accessedDate}},` : '',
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
    let edition = '';
    let isbn = '';
    let accessedDate = '';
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
      else if (tag === 'ET') edition = val.trim();
      else if (tag === 'SN') isbn = val.trim();
      else if (tag === 'Y2') accessedDate = val.trim();
      else if (tag === 'DO') doi = val.trim();
      else if (tag === 'UR') url = val.trim();
    }

    const risToType: Record<string, CslItemType> = {
      JOUR: 'article-journal',
      NEWS: 'article-newspaper',
      MGZN: 'article-magazine',
      BOOK: 'book',
      CHAP: 'chapter',
      ENCYC: 'entry-encyclopedia',
      CONF: 'paper-conference',
      CPAPER: 'paper-conference',
      THES: 'thesis',
      RPRT: 'report',
      UNPB: 'preprint',
      ELEC: 'webpage',
      WEB: 'webpage',
      STAT: 'legislation',
      BILL: 'legislation',
      LEGAL: 'legislation',
      PAT: 'patent',
      COMP: 'software',
      DATA: 'software',
      MPCT: 'motion_picture',
      VIDEO: 'motion_picture',
      SOUND: 'motion_picture',
      PCOMM: 'interview',
    };

    const type: CslItemType = risToType[ty] || 'webpage';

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
      edition: edition || undefined,
      isbn: isbn || undefined,
      accessedDate: accessedDate || undefined,
      doi: doi || undefined,
      url: url || undefined,
      addedAt: Date.now(),
    };
  });
}

export function exportRIS(refs: CslReference[]): string {
  const risMap: Record<CslItemType, string> = {
    'article-journal': 'JOUR',
    'article-newspaper': 'NEWS',
    'article-magazine': 'MGZN',
    book: 'BOOK',
    chapter: 'CHAP',
    'entry-encyclopedia': 'ENCYC',
    'paper-conference': 'CONF',
    thesis: 'THES',
    report: 'RPRT',
    preprint: 'UNPB',
    webpage: 'ELEC',
    legislation: 'STAT',
    patent: 'PAT',
    software: 'COMP',
    motion_picture: 'MPCT',
    interview: 'PCOMM',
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
        r.edition ? `ET  - ${r.edition}` : '',
        r.publisher ? `PB  - ${r.publisher}` : '',
        r.publisherPlace ? `CY  - ${r.publisherPlace}` : '',
        r.isbn ? `SN  - ${r.isbn}` : '',
        r.doi ? `DO  - ${r.doi}` : '',
        r.url ? `UR  - ${r.url}` : '',
        r.accessedDate ? `Y2  - ${r.accessedDate}` : '',
        `ER  -`,
      ].filter(Boolean);
      return lines.join('\n');
    })
    .join('\n\n');
}

export function exportCslJson(refs: CslReference[]): string {
  const toCslDate = (year?: string) => {
    const clean = (year || '').trim();
    const match = /\b(\d{4})\b/.exec(clean);
    if (!match) return undefined;
    return { 'date-parts': [[Number(match[1])]] };
  };

  const toCslAuthors = (authors: CslAuthor[]) =>
    authors.map((a) =>
      a.literal
        ? { literal: a.literal }
        : {
            ...(a.family ? { family: a.family } : {}),
            ...(a.given ? { given: a.given } : {}),
          }
    );

  const items = refs.map((r) => {
    const item: Record<string, unknown> = {
      id: r.citeKey || r.id,
      'citation-key': r.citeKey,
      type: r.type,
      title: r.title,
    };
    if (r.authors.length > 0) item.author = toCslAuthors(r.authors);
    if (r.editors) {
      item.editor = r.editors
        .split(';')
        .map((e) => e.trim())
        .filter(Boolean)
        .map((literal) => ({ literal }));
    }
    const issued = toCslDate(r.issuedYear);
    if (issued) item.issued = issued;
    if (r.containerTitle) item['container-title'] = r.containerTitle;
    if (r.publisher) item.publisher = r.publisher;
    if (r.publisherPlace) item['publisher-place'] = r.publisherPlace;
    if (r.volume) item.volume = r.volume;
    if (r.issue) item.issue = r.issue;
    if (r.pages) item.page = r.pages;
    if (r.edition) item.edition = r.edition;
    if (r.section) item.section = r.section;
    if (r.doi) item.DOI = r.doi;
    if (r.isbn) item.ISBN = r.isbn;
    if (r.url) item.URL = r.url;
    if (r.accessedDate) item.accessed = { raw: r.accessedDate };
    return item;
  });

  return JSON.stringify(items, null, 2);
}

function mapExternalWorkType(rawType?: string): CslItemType {
  const t = String(rawType || '').toLowerCase();
  if (t === 'book' || t === 'monograph' || t === 'edited-book') return 'book';
  if (t === 'book-chapter' || t === 'book-section') return 'chapter';
  if (t === 'proceedings-article' || t === 'conference-paper') return 'paper-conference';
  if (t === 'posted-content' || t === 'preprint') return 'preprint';
  if (t === 'dissertation' || t === 'thesis') return 'thesis';
  if (t === 'report' || t === 'report-series') return 'report';
  if (t === 'reference-entry') return 'entry-encyclopedia';
  if (t === 'dataset' || t === 'software') return 'software';
  if (t === 'patent') return 'patent';
  return 'article-journal';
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
      type: mapExternalWorkType(w.type),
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

export function mapPubMedSummaryToCsl(pmid: string, doc: Record<string, any>): CslReference | null {
  if (!doc || !doc.title) return null;
  const rawAuthors: Array<{ name?: string }> = Array.isArray(doc.authors) ? doc.authors : [];
  const authors: CslAuthor[] = rawAuthors
    .map((a) => {
      const name = String(a?.name || '').trim();
      if (!name) return null;
      const parts = name.split(/\s+/);
      if (parts.length >= 2) {
        const last = parts[parts.length - 1];
        // PubMed esummary format is usually "Smith JA"
        if (/^[A-Z]{1,4}$/.test(last)) {
          return {
            family: parts.slice(0, -1).join(' '),
            given: last.split('').join('. ') + '.',
          };
        }
      }
      return splitPersonName(name);
    })
    .filter((x): x is CslAuthor => Boolean(x));

  const yearMatch = /\b(\d{4})\b/.exec(String(doc.pubdate || doc.epubdate || ''));
  const year = yearMatch ? yearMatch[1] : 's.d.';
  const articleIds: Array<{ idtype?: string; value?: string }> = Array.isArray(doc.articleids)
    ? doc.articleids
    : [];
  const doiObj = articleIds.find((x) => x.idtype === 'doi');
  const title = String(doc.title || 'Sem título').replace(/\.$/, '').trim();

  return {
    id: `ref-pmid-${pmid}-${Date.now()}`,
    citeKey: makeCiteKey(authors, year, title),
    type: 'article-journal',
    title,
    containerTitle: doc.fulljournalname || doc.source || undefined,
    authors,
    issuedYear: year,
    volume: doc.volume || undefined,
    issue: doc.issue || undefined,
    pages: doc.pages || undefined,
    doi: doiObj?.value || undefined,
    pmid,
    url: `https://pubmed.ncbi.nlm.nih.gov/${pmid}/`,
    addedAt: Date.now(),
  };
}

export async function fetchPubMedByPmid(rawPmid: string): Promise<CslReference | null> {
  const cleanPmid = rawPmid.replace(/^(pmid:|https?:\/\/pubmed\.ncbi\.nlm\.nih\.gov\/)/i, '').replace(/\D+/g, '');
  if (!cleanPmid) return null;
  try {
    const res = await fetch(
      `https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esummary.fcgi?db=pubmed&id=${encodeURIComponent(cleanPmid)}&retmode=json`
    );
    if (!res.ok) return null;
    const data = await res.json();
    const doc = data?.result?.[cleanPmid];
    return mapPubMedSummaryToCsl(cleanPmid, doc);
  } catch {
    return null;
  }
}

export function mapOpenAlexWorkToCsl(work: Record<string, any>): CslReference | null {
  if (!work || (!work.title && !work.display_name)) return null;
  const title = String(work.title || work.display_name || 'Sem título').trim();
  const year = work.publication_year ? String(work.publication_year) : 's.d.';
  const authorships: Array<{ author?: { display_name?: string } }> = Array.isArray(work.authorships)
    ? work.authorships
    : [];
  const authors: CslAuthor[] = authorships
    .map((a) => (a.author?.display_name ? splitPersonName(a.author.display_name) : null))
    .filter((x): x is CslAuthor => Boolean(x));
  const rawDoi = typeof work.doi === 'string' ? work.doi.replace(/^https?:\/\/doi\.org\//i, '') : undefined;
  const sourceName = work.primary_location?.source?.display_name || undefined;
  const bib = work.biblio || {};
  const pages =
    bib.first_page && bib.last_page
      ? `${bib.first_page}–${bib.last_page}`
      : bib.first_page || undefined;

  return {
    id: `ref-openalex-${Date.now()}`,
    citeKey: makeCiteKey(authors, year, title),
    type: mapExternalWorkType(work.type),
    title,
    containerTitle: sourceName,
    authors,
    issuedYear: year,
    volume: bib.volume || undefined,
    issue: bib.issue || undefined,
    pages,
    doi: rawDoi,
    url: work.id || (rawDoi ? `https://doi.org/${rawDoi}` : undefined),
    retractedWarning: Boolean(work.is_retracted),
    addedAt: Date.now(),
  };
}

export async function fetchOpenAlexWork(rawIdOrUrl: string): Promise<CslReference | null> {
  const clean = rawIdOrUrl.trim().replace(/^https?:\/\/(api\.)?openalex\.org\/(works\/)?/i, '');
  if (!clean) return null;
  const apiId = /^W\d+$/i.test(clean)
    ? clean.toUpperCase()
    : clean.startsWith('10.')
    ? `https://doi.org/${clean}`
    : clean;
  try {
    const res = await fetch(`https://api.openalex.org/works/${encodeURIComponent(apiId)}`);
    if (!res.ok) return null;
    const work = await res.json();
    return mapOpenAlexWorkToCsl(work);
  } catch {
    return null;
  }
}

export interface DoiAuditResult {
  status: 'valid' | 'invalid' | 'retracted';
  retracted: boolean;
  message: string;
}

export function evaluateCrossrefDoiResponse(
  ok: boolean,
  message?: Record<string, any> | null
): DoiAuditResult {
  if (!ok || !message) {
    return {
      status: 'invalid',
      retracted: false,
      message: 'DOI não localizado ou inválido no registo Crossref.',
    };
  }
  const updates = Array.isArray(message['update-to']) ? message['update-to'] : [];
  const relation = message.relation || {};
  const hasRetractionUpdate = updates.some(
    (u: { type?: string; label?: string }) =>
      /retract/i.test(String(u?.type || '')) || /retract/i.test(String(u?.label || ''))
  );
  const hasRetractionRelation =
    Array.isArray(relation['is-retracted-by']) && relation['is-retracted-by'].length > 0;

  if (hasRetractionUpdate || hasRetractionRelation) {
    return {
      status: 'retracted',
      retracted: true,
      message: 'Alerta Crossref: esta obra possui aviso de retratação científica.',
    };
  }
  return {
    status: 'valid',
    retracted: false,
    message: 'DOI ativo e sem registo de retratação no Crossref.',
  };
}

export async function verifyDoiStatusAndRetraction(rawDoi: string): Promise<DoiAuditResult> {
  const cleanDoi = rawDoi.trim().replace(/^https?:\/\/(dx\.)?doi\.org\//i, '');
  if (!cleanDoi) {
    return { status: 'invalid', retracted: false, message: 'DOI vazio.' };
  }
  try {
    const res = await fetch(`https://api.crossref.org/works/${encodeURIComponent(cleanDoi)}`);
    if (!res.ok) {
      return evaluateCrossrefDoiResponse(false, null);
    }
    const json = await res.json();
    return evaluateCrossrefDoiResponse(true, json?.message || null);
  } catch {
    return {
      status: 'invalid',
      retracted: false,
      message: 'Não foi possível contactar o Crossref (modo offline ou erro de rede).',
    };
  }
}

// ============================================================================
// Read-Only Cloud Bibliographic Connectors (CSL-JSON, Zotero, ORCID, HTTPS Feeds)
// ============================================================================

const DIRECT_CSL_TYPES = new Set<CslItemType>([
  'article-journal',
  'article-newspaper',
  'article-magazine',
  'book',
  'chapter',
  'entry-encyclopedia',
  'paper-conference',
  'thesis',
  'report',
  'preprint',
  'webpage',
  'legislation',
  'patent',
  'software',
  'motion_picture',
  'interview',
]);

export function mapCslTypeToItemType(rawType?: string): CslItemType {
  const t = String(rawType || '').trim().toLowerCase().replace(/_/g, '-');
  if (rawType && DIRECT_CSL_TYPES.has(rawType as CslItemType)) {
    return rawType as CslItemType;
  }
  if (t === 'journal-article' || t === 'article-journal' || t === 'article') return 'article-journal';
  if (t === 'newspaper-article' || t === 'article-newspaper') return 'article-newspaper';
  if (t === 'magazine-article' || t === 'article-magazine') return 'article-magazine';
  if (t === 'book' || t === 'monograph' || t === 'edited-book' || t === 'edited-volume') return 'book';
  if (t === 'chapter' || t === 'book-chapter' || t === 'book-section') return 'chapter';
  if (t === 'entry-encyclopedia' || t === 'entry-dictionary' || t === 'encyclopedia-entry' || t === 'dictionary-entry' || t === 'reference-entry') {
    return 'entry-encyclopedia';
  }
  if (t === 'paper-conference' || t === 'conference-paper' || t === 'proceedings-article' || t === 'conference-abstract' || t === 'speech') {
    return 'paper-conference';
  }
  if (t === 'thesis' || t === 'dissertation' || t === 'dissertation-thesis' || t === 'supervised-student-publication') {
    return 'thesis';
  }
  if (t === 'report' || t === 'report-series' || t === 'working-paper' || t === 'standards-and-policy' || t === 'technical-standard') {
    return 'report';
  }
  if (t === 'preprint' || t === 'posted-content' || t === 'manuscript' || t === 'research-tool') {
    return 'preprint';
  }
  if (t === 'webpage' || t === 'post-weblog' || t === 'post' || t === 'website' || t === 'online-resource') {
    return 'webpage';
  }
  if (t === 'legislation' || t === 'bill' || t === 'statute' || t === 'legal-case' || t === 'treaty' || t === 'regulation') {
    return 'legislation';
  }
  if (t === 'patent' || t === 'invention') return 'patent';
  if (t === 'software' || t === 'dataset' || t === 'data-set') return 'software';
  if (t === 'motion-picture' || t === 'broadcast' || t === 'musical-score' || t === 'song' || t === 'artistic-performance') {
    return 'motion_picture';
  }
  if (t === 'interview' || t === 'personal-communication') return 'interview';
  return 'book';
}

function extractCslYear(dateObj: unknown): string {
  if (!dateObj) return '';
  if (typeof dateObj === 'string') {
    const m = /\d{4}/.exec(dateObj);
    return m ? m[0] : '';
  }
  if (typeof dateObj === 'number' && Number.isFinite(dateObj)) {
    return String(dateObj);
  }
  if (typeof dateObj === 'object') {
    const d = dateObj as Record<string, any>;
    const dp = Array.isArray(d['date-parts']) ? d['date-parts'][0] : null;
    if (Array.isArray(dp) && dp[0] !== undefined && dp[0] !== null) {
      return String(dp[0]);
    }
    const raw = String(d.raw || d.literal || '');
    const m = /\d{4}/.exec(raw);
    if (m) return m[0];
  }
  return '';
}

function formatCslDateText(dateObj: unknown): string {
  if (!dateObj || typeof dateObj !== 'object') return '';
  const d = dateObj as Record<string, any>;
  if (typeof d.raw === 'string' && d.raw.trim()) return d.raw.trim();
  if (typeof d.literal === 'string' && d.literal.trim()) return d.literal.trim();
  const dp = Array.isArray(d['date-parts']) ? d['date-parts'][0] : null;
  if (Array.isArray(dp) && dp.length > 0) {
    return dp.filter((p) => p !== null && p !== undefined).join('-');
  }
  return '';
}

function mapCslAuthorsList(rawAuthors: unknown): CslAuthor[] {
  if (!Array.isArray(rawAuthors)) return [];
  return rawAuthors
    .map((a: any): CslAuthor | null => {
      if (!a) return null;
      if (typeof a === 'string') return splitPersonName(a);
      if (typeof a === 'object') {
        if (a.literal) return { family: String(a.literal).trim(), given: '', literal: String(a.literal).trim() };
        if (a.family || a.given) {
          return {
            family: String(a.family || '').trim() || String(a.given || '').trim(),
            given: String(a.given || '').trim(),
          };
        }
        if (a.name) return splitPersonName(String(a.name));
      }
      return null;
    })
    .filter((x): x is CslAuthor => Boolean(x && (x.family || x.literal)));
}

export function parseCslJson(rawOrObj: string | unknown): CslReference[] {
  let data: unknown = rawOrObj;
  if (typeof rawOrObj === 'string') {
    const trimmed = rawOrObj.trim();
    if (!trimmed) return [];
    try {
      data = JSON.parse(trimmed);
    } catch {
      return [];
    }
  }

  let items: unknown[] = [];
  if (Array.isArray(data)) {
    items = data;
  } else if (data && typeof data === 'object') {
    const obj = data as Record<string, unknown>;
    if (Array.isArray(obj.items)) {
      items = obj.items;
    } else if (typeof obj.title === 'string' || typeof obj.id === 'string') {
      items = [obj];
    }
  }

  const now = Date.now();
  return items
    .map((raw, idx): CslReference | null => {
      if (!raw || typeof raw !== 'object') return null;
      const item = raw as Record<string, any>;
      const title = String(item.title || item['title-short'] || '').trim();
      if (!title) return null;

      const authors = mapCslAuthorsList(item.author);
      const editorsArr = mapCslAuthorsList(item.editor);
      const editors =
        editorsArr.length > 0
          ? editorsArr.map((e) => (e.literal ? e.literal : e.given ? `${e.given} ${e.family}` : e.family)).join('; ')
          : undefined;
      const issuedYear = extractCslYear(item.issued || item['event-date']) || 's.d.';
      const rawKey = typeof item['citation-key'] === 'string'
        ? item['citation-key']
        : typeof item.id === 'string' && /^[a-zA-Z0-9_:-]{2,32}$/.test(item.id)
        ? item.id
        : makeCiteKey(authors, issuedYear, title);

      const containerTitle = Array.isArray(item['container-title'])
        ? String(item['container-title'][0] || '').trim()
        : String(item['container-title'] || item['collection-title'] || '').trim();

      return {
        id: `ref-csl-${now}-${idx}`,
        citeKey: rawKey,
        type: mapCslTypeToItemType(item.type),
        title,
        containerTitle: containerTitle || undefined,
        editors,
        authors,
        issuedYear,
        publisher: item.publisher ? String(item.publisher).trim() : undefined,
        publisherPlace: item['publisher-place'] ? String(item['publisher-place']).trim() : undefined,
        volume: item.volume !== undefined ? String(item.volume).trim() : undefined,
        issue: item.issue !== undefined ? String(item.issue).trim() : item.number !== undefined ? String(item.number).trim() : undefined,
        pages: item.page ? String(item.page).trim() : undefined,
        edition: item.edition ? String(item.edition).trim() : item.version ? String(item.version).trim() : undefined,
        section: item.section ? String(item.section).trim() : undefined,
        doi: item.DOI ? String(item.DOI).trim().replace(/^https?:\/\/doi\.org\//i, '') : item.doi ? String(item.doi).trim() : undefined,
        isbn: item.ISBN ? String(item.ISBN).trim() : item.isbn ? String(item.isbn).trim() : undefined,
        url: item.URL ? String(item.URL).trim() : item.url ? String(item.url).trim() : undefined,
        accessedDate: formatCslDateText(item.accessed) || undefined,
        addedAt: now + idx,
      };
    })
    .filter((x): x is CslReference => Boolean(x));
}

export function detectAndParseBibContent(rawText: string): {
  format: 'csljson' | 'ris' | 'bibtex' | 'unknown';
  refs: CslReference[];
} {
  const trimmed = (rawText || '').trim();
  if (!trimmed) return { format: 'unknown', refs: [] };

  if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
    const cslRefs = parseCslJson(trimmed);
    if (cslRefs.length > 0) {
      return { format: 'csljson', refs: cslRefs };
    }
  }

  if (/^TY\s*-/m.test(trimmed) || trimmed.includes('TY  -')) {
    const risRefs = parseRIS(trimmed);
    if (risRefs.length > 0) {
      return { format: 'ris', refs: risRefs };
    }
  }

  if (/@[a-zA-Z]+\s*\{/.test(trimmed)) {
    const bibRefs = parseBibTeX(trimmed);
    if (bibRefs.length > 0) {
      return { format: 'bibtex', refs: bibRefs };
    }
  }

  return { format: 'unknown', refs: [] };
}

export interface ZoteroSpecifier {
  scope: 'users' | 'groups';
  id: string;
  collection?: string;
}

export function parseZoteroSpecifier(input: string): ZoteroSpecifier | null {
  const trimmed = (input || '').trim();
  if (!trimmed) return null;

  // Accept Zotero API or Web URLs: https://api.zotero.org/users/12345/collections/ABC/items
  const urlOrPathMatch =
    /(?:^|\/)(users|groups)\/([a-zA-Z0-9_-]{1,64})(?:\/collections\/([a-zA-Z0-9]{1,32}))?(?:\/|$|\?)/i.exec(
      trimmed
    );
  if (urlOrPathMatch) {
    return {
      scope: urlOrPathMatch[1].toLowerCase() === 'groups' ? 'groups' : 'users',
      id: urlOrPathMatch[2],
      collection: urlOrPathMatch[3] || undefined,
    };
  }

  // Accept shorthand: users:12345, group:67890, or plain numeric user ID
  const colonMatch = /^(user|users|group|groups)\s*[:/]\s*([a-zA-Z0-9_-]{1,64})(?:\s*[:/]\s*([a-zA-Z0-9]{1,32}))?$/i.exec(
    trimmed
  );
  if (colonMatch) {
    return {
      scope: colonMatch[1].toLowerCase().startsWith('group') ? 'groups' : 'users',
      id: colonMatch[2],
      collection: colonMatch[3] || undefined,
    };
  }

  if (/^\d{2,16}$/.test(trimmed)) {
    return { scope: 'users', id: trimmed };
  }

  return null;
}

export function normalizeOrcidId(input: string): string | null {
  const clean = (input || '')
    .trim()
    .replace(/^https?:\/\/(sandbox\.)?orcid\.org\//i, '')
    .replace(/[^0-9Xx]/g, '')
    .toUpperCase();
  if (!/^\d{15}[\dX]$/.test(clean)) return null;
  return `${clean.slice(0, 4)}-${clean.slice(4, 8)}-${clean.slice(8, 12)}-${clean.slice(12, 16)}`;
}

export function mapOrcidWorksToCsl(
  orcidPayload: Record<string, any>,
  authorFallback?: CslAuthor
): CslReference[] {
  const groups: any[] = Array.isArray(orcidPayload?.group) ? orcidPayload.group : [];
  const now = Date.now();
  const refs: CslReference[] = [];

  for (let idx = 0; idx < groups.length; idx += 1) {
    const summaries: any[] = Array.isArray(groups[idx]?.['work-summary'])
      ? groups[idx]['work-summary']
      : [];
    const summary = summaries[0];
    if (!summary) continue;

    const title = String(summary?.title?.title?.value || '').trim();
    if (!title) continue;

    const year = String(summary?.['publication-date']?.year?.value || '').trim() || 's.d.';
    const journalTitle = String(summary?.['journal-title']?.value || '').trim() || undefined;
    const extIds: any[] = Array.isArray(summary?.['external-ids']?.['external-id'])
      ? summary['external-ids']['external-id']
      : [];

    const doiEntry = extIds.find((e) => String(e?.['external-id-type'] || '').toLowerCase() === 'doi');
    const isbnEntry = extIds.find((e) => String(e?.['external-id-type'] || '').toLowerCase() === 'isbn');
    const rawDoi = doiEntry?.['external-id-value']
      ? String(doiEntry['external-id-value']).replace(/^https?:\/\/doi\.org\//i, '').trim()
      : undefined;
    const url =
      summary?.url?.value ||
      doiEntry?.['external-id-url']?.value ||
      (rawDoi ? `https://doi.org/${rawDoi}` : undefined);

    const authors: CslAuthor[] = authorFallback ? [authorFallback] : [];

    refs.push({
      id: `ref-orcid-${summary['put-code'] || idx}-${now}`,
      citeKey: makeCiteKey(authors, year, title),
      type: mapCslTypeToItemType(summary.type),
      title,
      containerTitle: journalTitle,
      authors,
      issuedYear: year,
      doi: rawDoi,
      isbn: isbnEntry?.['external-id-value'] ? String(isbnEntry['external-id-value']).trim() : undefined,
      url: url ? String(url).trim() : undefined,
      addedAt: now + idx,
    });
  }

  return refs;
}

export async function fetchZoteroLibrary(
  specifierInput: string,
  limit = 40
): Promise<{ refs: CslReference[]; error?: string }> {
  const spec = parseZoteroSpecifier(specifierInput);
  if (!spec) {
    return {
      refs: [],
      error: 'Identificador Zotero inválido (use ex.: users/123456, groups/789012 ou URL da coleção).',
    };
  }
  try {
    const params = new URLSearchParams({
      scope: spec.scope,
      id: spec.id,
      limit: String(limit),
    });
    if (spec.collection) params.set('collection', spec.collection);
    const res = await fetch(`/api/bib/zotero?${params.toString()}`);
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      return { refs: [], error: data?.message || `HTTP ${res.status}` };
    }
    const refs = parseCslJson(data?.items || []);
    return { refs };
  } catch {
    return { refs: [], error: 'Erro de rede ao consultar o conector Zotero.' };
  }
}

export async function fetchOrcidWorks(
  orcidInput: string
): Promise<{ refs: CslReference[]; orcid?: string; error?: string }> {
  const normalized = normalizeOrcidId(orcidInput);
  if (!normalized) {
    return {
      refs: [],
      error: 'ORCID inválido. Introduza um identificador no formato 0000-0002-1825-0097.',
    };
  }
  try {
    const res = await fetch(`/api/bib/orcid?orcid=${encodeURIComponent(normalized)}`);
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      return { refs: [], error: json?.message || `HTTP ${res.status}` };
    }
    const refs = mapOrcidWorksToCsl(json?.data || {});
    return { refs, orcid: normalized };
  } catch {
    return { refs: [], error: 'Erro de rede ao consultar o conector ORCID.' };
  }
}

export async function fetchBibUrlFeed(
  urlInput: string
): Promise<{ refs: CslReference[]; format?: string; error?: string }> {
  const trimmed = (urlInput || '').trim();
  if (!trimmed) {
    return { refs: [], error: 'Indique um endereço HTTPS público para o feed bibliográfico.' };
  }
  try {
    const res = await fetch('/api/bib/fetch', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url: trimmed }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      return { refs: [], error: data?.message || `HTTP ${res.status}` };
    }
    const parsed = detectAndParseBibContent(String(data?.content || ''));
    if (parsed.refs.length === 0) {
      return {
        refs: [],
        error: 'O feed remoto não continha entradas reconhecidas (CSL-JSON, BibTeX ou RIS).',
      };
    }
    return { refs: parsed.refs, format: parsed.format };
  } catch {
    return { refs: [], error: 'Erro de rede ao obter o feed bibliográfico remoto.' };
  }
}

export interface CitationMentionTrigger {
  query: string;
  triggerLength: number;
}

const CITATION_MENTION_RX = /(?:^|[\s(\["'“‘\uFFFC])@([a-zA-Z0-9_.-]{0,32})$/;

export function extractCitationMentionTrigger(
  textBeforeCursor: string
): CitationMentionTrigger | null {
  if (!textBeforeCursor) return null;
  const match = CITATION_MENTION_RX.exec(textBeforeCursor);
  if (!match) return null;
  const query = match[1] ?? '';
  return {
    query,
    triggerLength: 1 + query.length,
  };
}

export function filterCitationMentions(
  citations: CslReference[],
  query: string,
  limit = 8
): CslReference[] {
  if (!citations.length || limit <= 0) return [];
  const q = query.trim().toLowerCase();
  if (!q) return citations.slice(0, limit);

  const scored: Array<{ ref: CslReference; rank: number }> = [];
  for (const c of citations) {
    const keyLower = (c.citeKey || '').toLowerCase();
    const authorFamilies = c.authors.map((a) => (a.family || a.literal || '').toLowerCase());
    const fullAuthors = c.authors
      .map((a) => `${a.family || ''} ${a.given || ''} ${a.literal || ''}`.toLowerCase())
      .join(' ');
    const titleLower = (c.title || '').toLowerCase();
    const yearLower = (c.issuedYear || '').toLowerCase();
    const containerLower = (c.containerTitle || '').toLowerCase();

    let rank = -1;
    if (keyLower.startsWith(q)) {
      rank = 0;
    } else if (authorFamilies.some((fam) => fam.startsWith(q))) {
      rank = 1;
    } else if (
      keyLower.includes(q) ||
      fullAuthors.includes(q) ||
      titleLower.includes(q) ||
      yearLower.includes(q) ||
      containerLower.includes(q)
    ) {
      rank = 2;
    }

    if (rank >= 0) {
      scored.push({ ref: c, rank });
    }
  }

  scored.sort((a, b) => a.rank - b.rank);
  return scored.slice(0, limit).map((item) => item.ref);
}

export function computeCitationOrderIndexMap(citeKeys: string[]): Map<string, number> {
  const map = new Map<string, number>();
  let nextIdx = 1;
  for (const rawKey of citeKeys) {
    const key = (rawKey || '').trim();
    if (!key || map.has(key)) continue;
    map.set(key, nextIdx++);
  }
  return map;
}

export function formatCitationChipDisplay(params: {
  citeKey: string;
  mode: 'parenthetical' | 'narrative';
  locator?: string;
  citations: CslReference[];
  style: CitationStyleId;
  numericIndex?: number;
}): string {
  const { citeKey, mode, locator, citations, style, numericIndex = 1 } = params;
  const cleanLoc = normalizeCitationLocator(locator);
  const ref = citations.find((c) => c.citeKey === citeKey);
  if (!ref) {
    return cleanLoc ? `(@${citeKey}, ${cleanLoc})` : `(@${citeKey})`;
  }
  return formatInlineCitation(ref, {
    style,
    mode,
    locator: cleanLoc || undefined,
    numericIndex,
  });
}

export type DuplicateMatchReason = 'doi' | 'isbn' | 'title-author-year' | 'title-only';

export function normalizeDoiForCompare(doi?: string): string {
  return (doi || '')
    .trim()
    .replace(/^https?:\/\/(?:dx\.)?doi\.org\//i, '')
    .replace(/^doi:\s*/i, '')
    .trim()
    .toLowerCase();
}

export function normalizeIsbnForCompare(isbn?: string): string {
  return (isbn || '').replace(/[^0-9Xx]/g, '').toUpperCase();
}

export function normalizeTitleForCompare(title?: string): string {
  return (title || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
    .replace(/\s+/g, ' ');
}

function getFirstAuthorSurnameForCompare(ref: Partial<CslReference>): string {
  const first = ref.authors?.[0];
  if (!first) return '';
  const raw = first.family || first.literal || '';
  return raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export function findDuplicateReference(
  candidate: Partial<CslReference>,
  library: CslReference[],
  excludeId?: string
): { existing: CslReference; reason: DuplicateMatchReason } | null {
  const candDoi = normalizeDoiForCompare(candidate.doi);
  if (candDoi) {
    for (const existing of library) {
      if (excludeId && existing.id === excludeId) continue;
      const exDoi = normalizeDoiForCompare(existing.doi);
      if (exDoi && exDoi === candDoi) {
        return { existing, reason: 'doi' };
      }
    }
  }

  const candIsbn = normalizeIsbnForCompare(candidate.isbn);
  if (candIsbn.length >= 10) {
    for (const existing of library) {
      if (excludeId && existing.id === excludeId) continue;
      const exIsbn = normalizeIsbnForCompare(existing.isbn);
      if (exIsbn.length >= 10 && exIsbn === candIsbn) {
        return { existing, reason: 'isbn' };
      }
    }
  }

  const candTitle = normalizeTitleForCompare(candidate.title);
  if (candTitle.length >= 8) {
    const candYear = (candidate.issuedYear || '').trim();
    const candAuthor = getFirstAuthorSurnameForCompare(candidate);
    for (const existing of library) {
      if (excludeId && existing.id === excludeId) continue;
      const exTitle = normalizeTitleForCompare(existing.title);
      if (!exTitle || exTitle !== candTitle) continue;
      const exYear = (existing.issuedYear || '').trim();
      const exAuthor = getFirstAuthorSurnameForCompare(existing);
      const authorMatches = Boolean(candAuthor && exAuthor && candAuthor === exAuthor);
      const yearMatches = Boolean(candYear && exYear && candYear === exYear);
      if (authorMatches || yearMatches) {
        return { existing, reason: 'title-author-year' };
      }
      if (candTitle.length >= 25 && (!candAuthor || !exAuthor || !candYear || !exYear)) {
        return { existing, reason: 'title-only' };
      }
    }
  }

  return null;
}

export function mergeReferenceMetadata(
  existing: CslReference,
  incoming: CslReference
): { merged: CslReference; changed: boolean } {
  let changed = false;
  const pickField = (cur?: string, next?: string): string | undefined => {
    const c = (cur || '').trim();
    const n = (next || '').trim();
    if (!c && n) {
      changed = true;
      return n;
    }
    return cur;
  };

  const mergedAuthors =
    existing.authors && existing.authors.length > 0
      ? existing.authors
      : incoming.authors || [];
  if ((existing.authors?.length || 0) === 0 && mergedAuthors.length > 0) {
    changed = true;
  }

  const mergedYear =
    existing.issuedYear && existing.issuedYear !== 's.d.'
      ? existing.issuedYear
      : incoming.issuedYear || existing.issuedYear || 's.d.';
  if (mergedYear !== existing.issuedYear) {
    changed = true;
  }

  const merged: CslReference = {
    ...existing,
    authors: mergedAuthors,
    issuedYear: mergedYear,
    containerTitle: pickField(existing.containerTitle, incoming.containerTitle),
    editors: pickField(existing.editors, incoming.editors),
    publisher: pickField(existing.publisher, incoming.publisher),
    publisherPlace: pickField(existing.publisherPlace, incoming.publisherPlace),
    edition: pickField(existing.edition, incoming.edition),
    section: pickField(existing.section, incoming.section),
    volume: pickField(existing.volume, incoming.volume),
    issue: pickField(existing.issue, incoming.issue),
    pages: pickField(existing.pages, incoming.pages),
    doi: pickField(existing.doi, incoming.doi),
    isbn: pickField(existing.isbn, incoming.isbn),
    url: pickField(existing.url, incoming.url),
    accessedDate: pickField(existing.accessedDate, incoming.accessedDate),
  };

  return { merged, changed };
}

export function deduplicateIncomingReferences(
  incoming: CslReference[],
  existingLibrary: CslReference[]
): {
  added: CslReference[];
  updatedExisting: CslReference[];
  skippedDuplicates: Array<{
    incoming: CslReference;
    existing: CslReference;
    reason: DuplicateMatchReason;
  }>;
} {
  const running = [...existingLibrary];
  const updatedById = new Map<string, CslReference>();
  const addedIds = new Set<string>();
  const skippedDuplicates: Array<{
    incoming: CslReference;
    existing: CslReference;
    reason: DuplicateMatchReason;
  }> = [];

  for (const item of incoming) {
    const match = findDuplicateReference(item, running);
    if (match) {
      const targetIdx = running.findIndex((r) => r.id === match.existing.id);
      const currentTarget = targetIdx >= 0 ? running[targetIdx] : match.existing;
      const { merged, changed } = mergeReferenceMetadata(currentTarget, item);
      if (changed && targetIdx >= 0) {
        running[targetIdx] = merged;
        if (existingLibrary.some((r) => r.id === merged.id)) {
          updatedById.set(merged.id, merged);
        }
      }
      skippedDuplicates.push({
        incoming: item,
        existing: merged,
        reason: match.reason,
      });
      continue;
    }

    const uniqueKey = ensureUniqueCiteKey(item.citeKey, running);
    const prepared: CslReference =
      uniqueKey === item.citeKey ? item : { ...item, citeKey: uniqueKey };
    running.push(prepared);
    addedIds.add(prepared.id);
  }

  return {
    added: running.filter((r) => addedIds.has(r.id)),
    updatedExisting: Array.from(updatedById.values()),
    skippedDuplicates,
  };
}

export function findLibraryDuplicateGroups(
  library: CslReference[]
): Array<{
  primary: CslReference;
  duplicates: Array<{ ref: CslReference; reason: DuplicateMatchReason }>;
}> {
  const primaries: CslReference[] = [];
  const groupMap = new Map<
    string,
    { primary: CslReference; duplicates: Array<{ ref: CslReference; reason: DuplicateMatchReason }> }
  >();

  for (const item of library) {
    const match = findDuplicateReference(item, primaries);
    if (match) {
      const group = groupMap.get(match.existing.id);
      if (group) {
        group.duplicates.push({ ref: item, reason: match.reason });
      }
    } else {
      primaries.push(item);
      groupMap.set(item.id, { primary: item, duplicates: [] });
    }
  }

  return Array.from(groupMap.values()).filter((g) => g.duplicates.length > 0);
}

export function mergeLibraryDuplicates(
  library: CslReference[],
  docHtml = ''
): {
  library: CslReference[];
  mergedCount: number;
  keyRenames: Array<{ from: string; to: string }>;
} {
  const citedSet = new Set(extractCitedKeysFromHtml(docHtml));
  // Prefer keeping items that are already cited in the document as primary
  const orderedCandidates = [...library].sort((a, b) => {
    const aCited = citedSet.has(a.citeKey) ? 0 : 1;
    const bCited = citedSet.has(b.citeKey) ? 0 : 1;
    return aCited - bCited;
  });

  const kept: CslReference[] = [];
  const keyRenames: Array<{ from: string; to: string }> = [];
  let mergedCount = 0;

  for (const item of orderedCandidates) {
    const match = findDuplicateReference(item, kept);
    if (match) {
      const idx = kept.findIndex((r) => r.id === match.existing.id);
      if (idx >= 0) {
        const { merged } = mergeReferenceMetadata(kept[idx], item);
        kept[idx] = merged;
        if (item.citeKey !== merged.citeKey) {
          keyRenames.push({ from: item.citeKey, to: merged.citeKey });
        }
        mergedCount += 1;
      }
    } else {
      kept.push(item);
    }
  }

  return {
    library: kept,
    mergedCount,
    keyRenames,
  };
}
