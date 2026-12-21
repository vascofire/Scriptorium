import type {
  BibliographyAuthorRuleConfig,
  BibliographyTemplateGroupKey,
  BuiltInCitationStyleId,
  CitationStylePreset,
  CslAuthor,
  CslItemType,
  CslReference,
} from '../types/editor';

export interface PresetFormatCitationOptions {
  mode: 'parenthetical' | 'narrative';
  locator?: string;
  numericIndex?: number;
  suppressAuthor?: boolean;
  apudAuthor?: string;
  firstMention?: boolean;
}

export interface TemplateTokenDescriptor {
  token: string;
  labelPt: string;
  labelEn: string;
  example: string;
}

export const BIBLIOGRAPHY_TEMPLATE_TOKENS: TemplateTokenDescriptor[] = [
  { token: '{authors}', labelPt: 'Autores (regra da norma)', labelEn: 'Authors (style rule)', example: 'SILVA, Maria' },
  { token: '{authorsDot}', labelPt: 'Autores + ponto único', labelEn: 'Authors + single dot', example: 'SILVA, Maria.' },
  { token: '{year}', labelPt: 'Ano', labelEn: 'Year', example: '2024' },
  { token: '{title}', labelPt: 'Título da obra', labelEn: 'Work title', example: 'Metodologia Científica' },
  { token: '{container}', labelPt: 'Revista / Livro / Site', labelEn: 'Journal / Book / Site', example: 'Revista Lusófona' },
  { token: '{containerOrFallback}', labelPt: 'Revista / Livro (ou tipo)', labelEn: 'Container (or work type)', example: 'Periódico' },
  { token: '{editors}', labelPt: 'Editores / Organizadores', labelEn: 'Editors / Organizers', example: 'Costa, J. (Org.)' },
  { token: '{volume}', labelPt: 'Volume', labelEn: 'Volume', example: '12' },
  { token: '{issue}', labelPt: 'Número / Fascículo', labelEn: 'Issue / Number', example: '3' },
  { token: '{pages}', labelPt: 'Páginas', labelEn: 'Pages', example: '45–68' },
  { token: '{edition}', labelPt: 'Edição / Grau / Data', labelEn: 'Edition / Degree / Date', example: '3.ª ed.' },
  { token: '{section}', labelPt: 'Secção / Caderno', labelEn: 'Section', example: 'Dossiê' },
  { token: '{place}', labelPt: 'Local / Cidade', labelEn: 'Place / City', example: 'Lisboa' },
  { token: '{publisher}', labelPt: 'Editora / Instituição', labelEn: 'Publisher / Institution', example: 'Almedina' },
  { token: '{publisherOrContainer}', labelPt: 'Editora (ou Contentor)', labelEn: 'Publisher (or Container)', example: 'Almedina' },
  { token: '{doi}', labelPt: 'Identificador DOI', labelEn: 'DOI identifier', example: '10.1000/xyz' },
  { token: '{doiUrl}', labelPt: 'URL completo do DOI', labelEn: 'Full DOI URL', example: 'https://doi.org/10.1000/xyz' },
  { token: '{url}', labelPt: 'URL / Ligação Web', labelEn: 'Web URL', example: 'https://...' },
  { token: '{accessed}', labelPt: 'Data de acesso / consulta', labelEn: 'Access date', example: '12 maio 2024' },
  { token: '{index}', labelPt: 'Índice numérico', labelEn: 'Numeric index', example: '1' },
];

export function initialsFromGiven(given: string, dotted = true): string {
  const parts = (given || '')
    .trim()
    .split(/[\s-]+/)
    .filter(Boolean);
  return parts
    .map((p) => (dotted ? `${p[0].toUpperCase()}.` : p[0].toUpperCase()))
    .join(dotted ? ' ' : '');
}

export function normalizeCitationLocatorPure(raw?: string): string {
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

function endWithDot(text: string): string {
  const t = text.trimEnd();
  return t.endsWith('.') ? t : `${t}.`;
}

function getSurname(a: CslAuthor, upper = false): string {
  const raw = a.literal || a.family || a.given || 'Autor';
  return upper ? raw.toUpperCase() : raw;
}

function joinAuthorsText(names: string[], joinDelimiter: string, connector: string, useOxfordComma: boolean): string {
  if (names.length === 0) return '';
  if (names.length === 1) return names[0];
  const conn = connector.trim();
  if (names.length === 2) {
    return conn === ';' ? `${names[0]}; ${names[1]}` : `${names[0]} ${conn} ${names[1]}`;
  }
  if (conn === ';') {
    return names.join('; ');
  }
  const head = names.slice(0, -1).join(joinDelimiter);
  const tailSep = useOxfordComma ? `, ${conn} ` : ` ${conn} `;
  return `${head}${tailSep}${names[names.length - 1]}`;
}

export function formatInlineAuthorsFromPreset(
  authors: CslAuthor[],
  preset: CitationStylePreset,
  mode: 'parenthetical' | 'narrative',
  firstMention = true
): string {
  if (!authors || authors.length === 0) return 'Autor desconhecido';

  const rule = preset.inline;
  const upper =
    mode === 'parenthetical'
      ? rule.parentheticalAuthorCase === 'upper'
      : rule.narrativeAuthorCase === 'upper';

  if (authors.length === 1) {
    return getSurname(authors[0], upper);
  }

  if (authors.length === 2) {
    const conn =
      mode === 'parenthetical' ? rule.twoAuthorsConnectorParenthetical : rule.twoAuthorsConnectorNarrative;
    return joinAuthorsText(
      [getSurname(authors[0], upper), getSurname(authors[1], upper)],
      ', ',
      conn,
      false
    );
  }

  const threshold =
    firstMention && typeof rule.etAlThresholdFirstMention === 'number' && rule.etAlThresholdFirstMention > 0
      ? rule.etAlThresholdFirstMention
      : rule.etAlThreshold;

  if (authors.length >= threshold) {
    return `${getSurname(authors[0], upper)} ${rule.etAlText || 'et al.'}`.trim();
  }

  const surnames = authors.map((a) => getSurname(a, upper));
  if (mode === 'parenthetical') {
    return joinAuthorsText(
      surnames,
      rule.threePlusJoinDelimiterParenthetical,
      rule.threePlusConnectorParenthetical,
      rule.threePlusOxfordCommaParenthetical
    );
  }

  return joinAuthorsText(
    surnames,
    rule.threePlusJoinDelimiterNarrative,
    rule.threePlusConnectorNarrative,
    false
  );
}

export function formatInlineCitationFromPreset(
  ref: CslReference,
  preset: CitationStylePreset,
  opts: PresetFormatCitationOptions
): string {
  const { mode, locator, numericIndex = 1, suppressAuthor, apudAuthor, firstMention = true } = opts;
  const rule = preset.inline;
  const year = ref.issuedYear || 's.d.';
  const locNorm = normalizeCitationLocatorPure(locator);
  const loc = rule.locatorMode === 'strip-prefix' ? locNorm.replace(/^pp?\.\s*/i, '') : locNorm;
  const [openWrap, closeWrap] = rule.parentheticalWrap === '[]' ? ['[', ']'] : ['(', ')'];

  if (rule.citationKind === 'numeric') {
    const baseInner = loc
      ? `${numericIndex}${rule.locatorSeparatorParenthetical}${loc}`
      : `${numericIndex}`;
    const bracketed = `${openWrap}${baseInner}${closeWrap}`;
    if (mode === 'narrative') {
      if (rule.numericNarrativeFormat === 'in-bracket') {
        return `${rule.numericNarrativePrefix || 'em '}${bracketed}`;
      }
      const authorNames = ref.authors || [];
      let authorText = 'Autor desconhecido';
      if (authorNames.length === 1) authorText = getSurname(authorNames[0], false);
      else if (authorNames.length === 2) {
        authorText = `${getSurname(authorNames[0], false)} e ${getSurname(authorNames[1], false)}`;
      } else if (authorNames.length >= 3) {
        authorText = `${getSurname(authorNames[0], false)} ${rule.etAlText || 'et al.'}`.trim();
      }
      return `${authorText} ${bracketed}`;
    }
    return bracketed;
  }

  const authorText = formatInlineAuthorsFromPreset(ref.authors, preset, mode, firstMention);
  const apudPart = apudAuthor ? ` ${rule.apudLabel || 'apud'} ${apudAuthor}` : '';

  if (rule.citationKind === 'author-page') {
    if (mode === 'narrative') {
      return loc ? `${authorText} (${loc})` : `${authorText}`;
    }
    if (suppressAuthor) {
      return loc ? `${openWrap}${loc}${closeWrap}` : `${openWrap}${year}${closeWrap}`;
    }
    return loc
      ? `${openWrap}${authorText}${apudPart}${rule.locatorSeparatorParenthetical}${loc}${closeWrap}`
      : `${openWrap}${authorText}${apudPart}${closeWrap}`;
  }

  // author-date
  if (mode === 'narrative') {
    return loc
      ? `${authorText} (${year}${rule.locatorSeparatorNarrative}${loc})`
      : `${authorText} (${year})`;
  }
  if (suppressAuthor) {
    return loc
      ? `${openWrap}${year}${rule.locatorSeparatorParenthetical}${loc}${closeWrap}`
      : `${openWrap}${year}${closeWrap}`;
  }
  return loc
    ? `${openWrap}${authorText}${apudPart}${rule.authorYearSeparator}${year}${rule.locatorSeparatorParenthetical}${loc}${closeWrap}`
    : `${openWrap}${authorText}${apudPart}${rule.authorYearSeparator}${year}${closeWrap}`;
}

export function formatSingleBibAuthor(
  a: CslAuthor,
  index: number,
  nameFormat: BibliographyAuthorRuleConfig['nameFormat']
): string {
  if (a.literal) return a.literal;
  const fam = a.family || 'Autor';
  const giv = (a.given || '').trim();
  switch (nameFormat) {
    case 'LAST_INITIALS_DOT':
      return giv ? `${fam}, ${initialsFromGiven(giv, true)}` : fam;
    case 'LAST_UPPER_FIRST':
      return giv ? `${fam.toUpperCase()}, ${giv}` : fam.toUpperCase();
    case 'LAST_INITIALS_NODOT':
      return giv ? `${fam} ${initialsFromGiven(giv, false)}` : fam;
    case 'INITIALS_DOT_LAST':
      return giv ? `${initialsFromGiven(giv, true)} ${fam}` : fam;
    case 'MLA_FIRST_INVERTED':
      if (index === 0) return giv ? `${fam}, ${giv}` : fam;
      return giv ? `${giv} ${fam}` : fam;
    case 'LAST_FIRST':
    default:
      return giv ? `${fam}, ${giv}` : fam;
  }
}

export function formatBibliographyAuthorsFromPreset(
  authors: CslAuthor[],
  preset: CitationStylePreset
): string {
  if (!authors || authors.length === 0) return 'Autor Desconhecido.';
  const bib = preset.bibliography;
  const fmt = (a: CslAuthor, i: number) => formatSingleBibAuthor(a, i, bib.nameFormat);

  if (authors.length === 1) {
    return fmt(authors[0], 0);
  }

  if (authors.length > bib.maxAuthorsBeforeEtAl) {
    const keep = Math.max(1, Math.min(authors.length - 1, bib.etAlDisplayCount || 1));
    const head = authors
      .slice(0, keep)
      .map((a, i) => fmt(a, i))
      .join(bib.authorSeparator);
    if (bib.etAlUseEllipsisLastAuthor) {
      return `${head}, ... ${fmt(authors[authors.length - 1], authors.length - 1)}`;
    }
    const commaPrefix = bib.etAlCommaBefore ? ', ' : ' ';
    return `${head}${commaPrefix}${bib.etAlText || 'et al.'}`.trim();
  }

  if (authors.length === 2) {
    return `${fmt(authors[0], 0)}${bib.twoAuthorsConnector}${fmt(authors[1], 1)}`;
  }

  const head = authors
    .slice(0, -1)
    .map((a, i) => fmt(a, i))
    .join(bib.authorSeparator);
  return `${head}${bib.lastAuthorConnector}${fmt(authors[authors.length - 1], authors.length - 1)}`;
}

export function resolveTemplateGroupKey(type?: CslItemType): BibliographyTemplateGroupKey {
  if (type === 'article-journal' || type === 'article-newspaper' || type === 'article-magazine') {
    return 'periodical';
  }
  if (type === 'chapter' || type === 'entry-encyclopedia' || type === 'paper-conference') {
    return 'chapter';
  }
  if (type === 'thesis') return 'thesis';
  if (
    type === 'webpage' ||
    type === 'legislation' ||
    type === 'software' ||
    type === 'motion_picture' ||
    type === 'interview' ||
    type === 'preprint' ||
    type === 'patent' ||
    type === 'report'
  ) {
    return 'webpage';
  }
  if (type === 'book') return 'book';
  return 'default';
}

const escHtml = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

const stripTrailingDot = (s: string) => s.replace(/\.+$/, '').trim();
const normalizeEdition = (s: string) => {
  const trimmed = s.trim();
  if (!trimmed) return '';
  if (/\b(?:ed|rev|ampl|atual|imp|reimpr|vol|org|coord)\.$/i.test(trimmed)) return trimmed;
  return stripTrailingDot(trimmed);
};

function buildTemplateTokenMap(
  ref: CslReference,
  preset: CitationStylePreset,
  numericIndex: number
): Record<string, string> {
  const cleanDoiId = ref.doi ? escHtml(ref.doi.replace(/^https?:\/\/doi\.org\//i, '')) : '';
  const authorsRaw = formatBibliographyAuthorsFromPreset(ref.authors, preset);
  const authorsStr = escHtml(authorsRaw);
  const authorsDot = escHtml(endWithDot(authorsRaw));
  const year = escHtml(ref.issuedYear || 's.d.');
  const title = escHtml(stripTrailingDot(ref.title || 'Sem título'));
  const container = ref.containerTitle ? escHtml(ref.containerTitle) : '';
  const editors = ref.editors ? escHtml(ref.editors) : '';
  const section = ref.section ? escHtml(ref.section) : '';
  const place = ref.publisherPlace ? escHtml(ref.publisherPlace) : '';
  const pub = ref.publisher ? escHtml(ref.publisher) : '';
  const vol = ref.volume ? escHtml(ref.volume) : '';
  const issue = ref.issue ? escHtml(ref.issue) : '';
  const pages = ref.pages ? escHtml(ref.pages) : '';
  const edClean = ref.edition ? escHtml(normalizeEdition(ref.edition)) : '';
  const doiLink = cleanDoiId ? `https://doi.org/${cleanDoiId}` : '';
  const url = ref.url ? escHtml(ref.url) : '';
  const accessed = ref.accessedDate ? escHtml(ref.accessedDate) : '';
  const type = ref.type || 'book';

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

  const containerOrFallback = container || containerFallback;
  const journalNameApa = container || (type === 'article-journal' ? '' : containerFallback);

  const apaDateExtra =
    (type === 'article-newspaper' || type === 'article-magazine') && edClean
      ? `${year}, ${edClean}`
      : year;

  const apaWorkTag =
    type === 'thesis'
      ? `[${edClean || 'Dissertação ou Tese'}${pub ? `, ${pub}` : ''}]`
      : type === 'software'
      ? `[${edClean || 'Software'}]`
      : type === 'motion_picture'
      ? `[${edClean || 'Audiovisual'}]`
      : type === 'preprint'
      ? `[Preprint${container ? ` · ${container}` : ''}]`
      : type === 'report' && issue
      ? `(Relatório n.º ${issue})`
      : type === 'patent' && issue
      ? `(Patente n.º ${issue})`
      : type === 'legislation' && issue
      ? `(${issue})`
      : type === 'interview'
      ? `[${edClean || 'Entrevista'}]`
      : '';

  const apaEdition =
    edClean && !['thesis', 'software', 'motion_picture', 'interview'].includes(type) ? edClean : '';

  const apaExtraContainer =
    (type === 'webpage' || type === 'legislation' || type === 'motion_picture' || type === 'interview') &&
    container
      ? container
      : '';

  const abntNonJournalPlace = type !== 'article-journal' && place ? place : '';
  const abntNonJournalDateYear =
    type !== 'article-journal' && edClean ? `${edClean}, ${year}` : year;

  const abntKindTag =
    type === 'software'
      ? `${edClean || '[Software]'}.`
      : type === 'patent' && issue
      ? `Patente n.º ${issue}.`
      : type === 'report' && issue
      ? `Relatório ${issue}.`
      : type === 'preprint' && issue
      ? `Preprint ${issue}.`
      : type === 'legislation' && issue
      ? `${issue}.`
      : edClean
      ? `${edClean}.`
      : '';

  const harvardNonJournalDate = type !== 'article-journal' && edClean ? edClean : '';

  const apa7ChapterDetails = [edClean, pages ? `pp. ${pages}` : ''].filter(Boolean).join(', ');
  const apaIssueOnlyWhenNoVol = !vol && issue ? issue : '';
  const apaVolIssueBlock = vol ? `<i>${vol}</i>${issue ? `(${issue})` : ''}` : '';
  const volIssueCompact = vol ? `${vol}${issue ? `(${issue})` : ''}` : issue ? `(${issue})` : '';

  return {
    index: String(numericIndex),
    authors: authorsStr,
    authorsDot,
    year,
    title,
    container,
    containerFallback,
    containerOrFallback,
    journalNameApa,
    editors,
    section,
    place,
    publisher: pub,
    publisherOrContainer: pub || container,
    volume: vol,
    issue,
    pages,
    edition: edClean,
    edOrYear: edClean || year,
    doi: cleanDoiId,
    doiUrl: doiLink,
    url,
    urlIfNoDoi: !doiLink && url ? url : '',
    accessed,
    apaDateExtra,
    apaWorkTag,
    apaEdition,
    apaExtraContainer,
    apa7ChapterDetails,
    apaIssueOnlyWhenNoVol,
    apaVolIssueBlock,
    volIssueCompact,
    abntNonJournalPlace,
    abntNonJournalDateYear,
    abntKindTag,
    harvardNonJournalDate,
  };
}

const I_OPEN = '\uE001I\uE002';
const I_CLOSE = '\uE001/I\uE002';
const B_OPEN = '\uE001B\uE002';
const B_CLOSE = '\uE001/B\uE002';

function encodeTemplateFormatting(rawTemplate: string): string {
  // Preserve explicit <i>...</i> / <b>...</b> markers safely while escaping other HTML
  let work = escHtml(rawTemplate || '');
  work = work
    .replace(/&lt;i&gt;([\s\S]*?)&lt;\/i&gt;/gi, `${I_OPEN}$1${I_CLOSE}`)
    .replace(/&lt;b&gt;([\s\S]*?)&lt;\/b&gt;/gi, `${B_OPEN}$1${B_CLOSE}`);
  // Bold (**text**) and italic (*text*)
  work = work.replace(/\*\*([^*\n]+?)\*\*/g, `${B_OPEN}$1${B_CLOSE}`);
  work = work.replace(/\*([^*\n]+?)\*/g, `${I_OPEN}$1${I_CLOSE}`);
  return work;
}

interface BlockFrame {
  parts: string[];
  directTokenCount: number;
  directNonEmptyCount: number;
  innerNonEmptyCount: number;
}

function evaluateConditionalBlocks(input: string, tokens: Record<string, string>): string {
  const stack: BlockFrame[] = [
    { parts: [], directTokenCount: 0, directNonEmptyCount: 0, innerNonEmptyCount: 0 },
  ];
  let i = 0;
  const len = input.length;

  while (i < len) {
    if (input[i] === '{' && input[i + 1] === '{') {
      // Disambiguate {{{token}}}: if chars at i+2 are not '{', check if matching '}' precedes '}}' cleanly.
      // Only treat `{{` as a conditional opener; `{token}` directly inside starts at `i+2` with `{`.
      stack.push({ parts: [], directTokenCount: 0, directNonEmptyCount: 0, innerNonEmptyCount: 0 });
      i += 2;
      continue;
    }

    if (input[i] === '}' && input[i + 1] === '}' && stack.length > 1) {
      const top = stack.pop()!;
      const shouldKeep =
        top.directTokenCount > 0 ? top.directNonEmptyCount > 0 : top.innerNonEmptyCount > 0;
      const rendered = shouldKeep ? top.parts.join('') : '';
      const parent = stack[stack.length - 1];
      if (rendered) {
        parent.parts.push(rendered);
        parent.innerNonEmptyCount += 1;
      }
      i += 2;
      continue;
    }

    if (input[i] === '{') {
      const closeIdx = input.indexOf('}', i + 1);
      if (closeIdx > i + 1) {
        const expr = input.slice(i + 1, closeIdx);
        // Only consume if expr contains no `{` (i.e. valid `{key}` or `{key|fallback}`)
        if (!expr.includes('{') && /^[a-zA-Z0-9_]+(?:\|[\s\S]*)?$/.test(expr)) {
          const pipeIdx = expr.indexOf('|');
          const key = pipeIdx >= 0 ? expr.slice(0, pipeIdx) : expr;
          const fallback = pipeIdx >= 0 ? expr.slice(pipeIdx + 1) : undefined;
          const cur = stack[stack.length - 1];
          if (key in tokens) {
            cur.directTokenCount += 1;
            const rawVal = tokens[key];
            const resolved = rawVal !== '' ? rawVal : fallback !== undefined ? fallback : '';
            if (resolved !== '') {
              cur.directNonEmptyCount += 1;
              cur.parts.push(resolved);
            }
          } else {
            cur.parts.push(`{${expr}}`);
          }
          i = closeIdx + 1;
          continue;
        }
      }
    }

    stack[stack.length - 1].parts.push(input[i]);
    i += 1;
  }

  // Flush any unclosed frames gracefully
  while (stack.length > 1) {
    const top = stack.pop()!;
    const shouldKeep =
      top.directTokenCount > 0 ? top.directNonEmptyCount > 0 : top.innerNonEmptyCount > 0;
    if (shouldKeep) {
      stack[stack.length - 1].parts.push(top.parts.join(''));
    }
  }

  return stack[0].parts.join('');
}

function normalizeHtmlDots(html: string): string {
  return html
    .replace(/<\/i>\.\.(?!\.)/g, '</i>.')
    .replace(/<\/b>\.\.(?!\.)/g, '</b>.')
    .replace(/(^|[^.])\.\.(?!\.)/g, '$1.')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

export function renderBibliographyTemplate(
  template: string,
  ref: CslReference,
  preset: CitationStylePreset,
  numericIndex = 1
): string {
  const tokenMap = buildTemplateTokenMap(ref, preset, numericIndex);
  const formatted = encodeTemplateFormatting(template);
  const resolved = evaluateConditionalBlocks(formatted, tokenMap)
    .split(I_OPEN)
    .join('<i>')
    .split(I_CLOSE)
    .join('</i>')
    .split(B_OPEN)
    .join('<b>')
    .split(B_CLOSE)
    .join('</b>');
  return normalizeHtmlDots(resolved);
}

export function formatBibliographyEntryHtmlFromPreset(
  ref: CslReference,
  preset: CitationStylePreset,
  numericIndex = 1
): string {
  const type = ref.type || 'book';
  const overrideTpl = preset.templates.typeOverrides?.[type];
  const groupKey = resolveTemplateGroupKey(type);
  const template =
    (overrideTpl && overrideTpl.trim()) ||
    preset.templates[groupKey] ||
    preset.templates.default;
  return renderBibliographyTemplate(template, ref, preset, numericIndex);
}

export function formatBibliographyEntryTextFromPreset(
  ref: CslReference,
  preset: CitationStylePreset,
  numericIndex = 1
): string {
  return formatBibliographyEntryHtmlFromPreset(ref, preset, numericIndex)
    .replace(/<[^>]+>/g, '')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&');
}

export function sortBibliographyFromPreset(
  refs: CslReference[],
  preset: CitationStylePreset,
  citedKeysOrder: string[]
): CslReference[] {
  if (preset.bibliography.sortOrder === 'cited-order') {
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

// ============================================================================
// 10 Built-In Declarative Presets (exact mirrors of built-in style rules)
// ============================================================================

const APA7_PRESET: CitationStylePreset = {
  id: 'apa-7',
  name: 'APA 7.ª Edição (2020)',
  shortName: 'APA 7',
  system: 'autor-data',
  description:
    'Usa "et al." logo a partir de 3 autores na 1.ª citação; até 20 autores na lista final; omite local de publicação e "Disponível em".',
  isBuiltIn: true,
  basedOnId: 'apa-7',
  parentheticalExample: '(Silva & Costa, 2024, p. 45)',
  narrativeExample: 'Silva e Costa (2024, p. 45)',
  inline: {
    citationKind: 'author-date',
    parentheticalWrap: '()',
    numericNarrativeFormat: 'author-bracket',
    numericNarrativePrefix: '',
    parentheticalAuthorCase: 'normal',
    narrativeAuthorCase: 'normal',
    twoAuthorsConnectorParenthetical: '&',
    twoAuthorsConnectorNarrative: 'e',
    threePlusJoinDelimiterParenthetical: ', ',
    threePlusConnectorParenthetical: '&',
    threePlusOxfordCommaParenthetical: true,
    threePlusJoinDelimiterNarrative: ', ',
    threePlusConnectorNarrative: 'e',
    etAlThreshold: 3,
    etAlText: 'et al.',
    authorYearSeparator: ', ',
    locatorMode: 'keep-prefix',
    locatorSeparatorParenthetical: ', ',
    locatorSeparatorNarrative: ', ',
    apudLabel: 'apud',
  },
  bibliography: {
    sortOrder: 'alphabetical',
    nameFormat: 'LAST_INITIALS_DOT',
    maxAuthorsBeforeEtAl: 20,
    etAlDisplayCount: 19,
    etAlUseEllipsisLastAuthor: true,
    etAlText: 'et al.',
    etAlCommaBefore: false,
    authorSeparator: ', ',
    twoAuthorsConnector: ', & ',
    lastAuthorConnector: ', & ',
    endAuthorsWithDot: false,
  },
  templates: {
    periodical:
      '{authors} ({apaDateExtra}). {title}. {{*{journalNameApa}*{{ ({section})}}{{, {apaVolIssueBlock}}}{{, {apaIssueOnlyWhenNoVol}}}{{, {pages}}}.}}{{ {doiUrl}}}{{ {urlIfNoDoi}}}',
    chapter:
      '{authors} ({year}). {title}. Em {{ {editors}, }}*{containerOrFallback}*{{ ({apa7ChapterDetails})}}.{{ {publisher}.}}{{ {doiUrl}}}{{ {urlIfNoDoi}}}',
    book:
      '{authors} ({year}). *{title}*{{ ({apaEdition})}}{{ {apaWorkTag}}}.{{ {publisher}.}}{{ {doiUrl}}}{{ {urlIfNoDoi}}}',
    thesis:
      '{authors} ({year}). *{title}* {{ {apaWorkTag}}}.{{ {publisher}.}}{{ {doiUrl}}}{{ {urlIfNoDoi}}}',
    webpage:
      '{authors} ({year}). *{title}*{{ ({apaEdition})}}{{ {apaWorkTag}}}.{{ {apaExtraContainer}.}}{{ {publisher}.}}{{ {doiUrl}}}{{ {urlIfNoDoi}}}',
    default:
      '{authors} ({year}). *{title}*{{ ({apaEdition})}}{{ {apaWorkTag}}}.{{ {publisher}.}}{{ {doiUrl}}}{{ {urlIfNoDoi}}}',
  },
};

const APA6_PRESET: CitationStylePreset = {
  ...APA7_PRESET,
  id: 'apa-6',
  name: 'APA 6.ª Edição (2010 — Legado)',
  shortName: 'APA 6',
  description:
    'Lista 3 a 5 autores na 1.ª citação; até 7 autores nas referências; inclui Cidade: Editora e "Disponível em".',
  basedOnId: 'apa-6',
  parentheticalExample: '(Silva, Costa, & Dias, 2018, p. 45)',
  narrativeExample: 'Silva, Costa e Dias (2018)',
  inline: {
    ...APA7_PRESET.inline,
    etAlThreshold: 3,
    etAlThresholdFirstMention: 6,
  },
  bibliography: {
    ...APA7_PRESET.bibliography,
    maxAuthorsBeforeEtAl: 7,
    etAlDisplayCount: 6,
    etAlUseEllipsisLastAuthor: true,
  },
  templates: {
    periodical:
      '{authors} ({apaDateExtra}). {title}. {{*{journalNameApa}*{{ ({section})}}{{, {apaVolIssueBlock}}}{{, {apaIssueOnlyWhenNoVol}}}{{, {pages}}}.}}{{ doi:{doi}}}{{ Disponível em {urlIfNoDoi}}}',
    chapter:
      '{authors} ({year}). {title}. Em {{ {editors}, }}*{containerOrFallback}*{{ ({apa7ChapterDetails})}}. {{{{ {place}: }}{publisher}.}}{{ doi:{doi}}}{{ Disponível em {urlIfNoDoi}}}',
    book:
      '{authors} ({year}). *{title}*{{ ({apaEdition})}}{{ {apaWorkTag}}}. {{{{ {place}: }}{publisher}.}}{{ doi:{doi}}}{{ Disponível em {urlIfNoDoi}}}',
    thesis:
      '{authors} ({year}). *{title}* {{ {apaWorkTag}}}. {{{{ {place}: }}{publisher}.}}{{ doi:{doi}}}{{ Disponível em {urlIfNoDoi}}}',
    webpage:
      '{authors} ({year}). *{title}*{{ ({apaEdition})}}{{ {apaWorkTag}}}.{{ {apaExtraContainer}.}} {{{{ {place}: }}{publisher}.}}{{ doi:{doi}}}{{ Disponível em {urlIfNoDoi}}}',
    default:
      '{authors} ({year}). *{title}*{{ ({apaEdition})}}{{ {apaWorkTag}}}. {{{{ {place}: }}{publisher}.}}{{ doi:{doi}}}{{ Disponível em {urlIfNoDoi}}}',
  },
};

const ABNT_2023_PRESET: CitationStylePreset = {
  id: 'abnt-2023',
  name: 'ABNT Atual (NBR 10520:2023 · NBR 6023:2025)',
  shortName: 'ABNT Atual',
  system: 'autor-data',
  description:
    'NBR 10520:2023 + NBR 6023:2025; inicial maiúscula (caixa baixa) entre parênteses; itálico em "et al."; ponto e vírgula entre autores.',
  isBuiltIn: true,
  basedOnId: 'abnt-2023',
  parentheticalExample: '(Silva; Costa, 2024, p. 45)',
  narrativeExample: 'Silva e Costa (2024, p. 45)',
  inline: {
    citationKind: 'author-date',
    parentheticalWrap: '()',
    numericNarrativeFormat: 'author-bracket',
    numericNarrativePrefix: '',
    parentheticalAuthorCase: 'normal',
    narrativeAuthorCase: 'normal',
    twoAuthorsConnectorParenthetical: ';',
    twoAuthorsConnectorNarrative: 'e',
    threePlusJoinDelimiterParenthetical: '; ',
    threePlusConnectorParenthetical: ';',
    threePlusOxfordCommaParenthetical: false,
    threePlusJoinDelimiterNarrative: ', ',
    threePlusConnectorNarrative: 'e',
    etAlThreshold: 4,
    etAlText: 'et al.',
    authorYearSeparator: ', ',
    locatorMode: 'keep-prefix',
    locatorSeparatorParenthetical: ', ',
    locatorSeparatorNarrative: ', ',
    apudLabel: 'apud',
  },
  bibliography: {
    sortOrder: 'alphabetical',
    nameFormat: 'LAST_UPPER_FIRST',
    maxAuthorsBeforeEtAl: 3,
    etAlDisplayCount: 1,
    etAlUseEllipsisLastAuthor: false,
    etAlText: 'et al.',
    etAlCommaBefore: false,
    authorSeparator: '; ',
    twoAuthorsConnector: '; ',
    lastAuthorConnector: '; ',
    endAuthorsWithDot: true,
  },
  templates: {
    periodical:
      '{authorsDot} {title}. **{containerOrFallback}**{{, {abntNonJournalPlace}}}{{, {section}}}{{, v. {volume}}}{{, n. {issue}}}{{, p. {pages}}}, {abntNonJournalDateYear}.{{ DOI: {doiUrl}.}}{{ Disponível em: {url}.}}{{ Acesso em: {accessed}.}}',
    chapter:
      '{authorsDot} {title}. Em: {{ {editors}. }}**{containerOrFallback}**.{{ {edition}.}} {place|[S.l.]}: {publisher|[s.n.]}, {year}.{{ p. {pages}.}}{{ DOI: {doiUrl}.}}{{ Disponível em: {url}.}}{{ Acesso em: {accessed}.}}',
    book:
      '{authorsDot} **{title}**.{{ {edition}.}} {place|[S.l.]}: {publisher|[s.n.]}, {year}.{{ DOI: {doiUrl}.}}{{ Disponível em: {urlIfNoDoi}.}}{{ Acesso em: {accessed}.}}',
    thesis:
      '{authorsDot} **{title}**. {year}. {edition|Dissertação / Tese} – {publisher|Instituição}, {place|[S.l.]}, {year}.{{ Disponível em: {url}.}}{{ Acesso em: {accessed}.}}',
    webpage:
      '{authorsDot} **{title}**.{{ {abntKindTag}}}{{ **{container}**,}}{{{{ {place}: }} {publisher},}} {year}.{{ DOI: {doiUrl}.}}{{ Disponível em: {url}.}}{{ Acesso em: {accessed}.}}',
    default:
      '{authorsDot} **{title}**.{{ {edition}.}} {place|[S.l.]}: {publisher|[s.n.]}, {year}.{{ DOI: {doiUrl}.}}{{ Disponível em: {urlIfNoDoi}.}}{{ Acesso em: {accessed}.}}',
  },
};

const ABNT_2002_PRESET: CitationStylePreset = {
  ...ABNT_2023_PRESET,
  id: 'abnt-2002',
  name: 'ABNT Anterior (NBR 10520:2002 · NBR 6023:2018 — Legado)',
  shortName: 'ABNT Anterior',
  description:
    'Versão imediatamente anterior: sobrenome em CAIXA ALTA entre parênteses (NBR 10520:2002) e referências pela NBR 6023:2018.',
  basedOnId: 'abnt-2002',
  parentheticalExample: '(SILVA; COSTA, 2024, p. 45)',
  narrativeExample: 'Silva e Costa (2024, p. 45)',
  inline: {
    ...ABNT_2023_PRESET.inline,
    parentheticalAuthorCase: 'upper',
  },
};

const NP_ISO_690_PRESET: CitationStylePreset = {
  id: 'np-iso-690-2024',
  name: 'Norma Portuguesa (NP ISO 690:2024)',
  shortName: 'NP ISO 690',
  system: 'autor-data',
  description:
    'Apelido em maiúsculas na referência bibliográfica, título em itálico, local de edição e data de consulta.',
  isBuiltIn: true,
  basedOnId: 'np-iso-690-2024',
  parentheticalExample: '(SILVA; COSTA, 2024, p. 45)',
  narrativeExample: 'Silva e Costa (2024, p. 45)',
  inline: { ...ABNT_2023_PRESET.inline, parentheticalAuthorCase: 'upper' },
  bibliography: { ...ABNT_2023_PRESET.bibliography, endAuthorsWithDot: false },
  templates: {
    periodical:
      '{authors} – {title}. *{containerOrFallback}*{{ ({section})}}. {edOrYear}{{, {volIssueCompact}}}{{, {pages}}}.{{ [Consult. {accessed}].}}{{ DOI {doiUrl}.}}{{ Disponível em: {urlIfNoDoi}.}}',
    chapter:
      '{authors} – {title}. Em: {{ {editors} – }}*{containerOrFallback}*. {{ {place}: }}{publisher|s.n.}, {year}{{, p. {pages}}}.{{ [Consult. {accessed}].}}{{ DOI {doiUrl}.}}{{ Disponível em: {urlIfNoDoi}.}}',
    book:
      '{authors} – *{title}*{{ ({edition})}}{{ ({issue})}}. {{ {place}: }}{publisherOrContainer|s.n.}, {year}.{{ [Consult. {accessed}].}}{{ DOI {doiUrl}.}}{{ Disponível em: {urlIfNoDoi}.}}',
    thesis:
      '{authors} – *{title}*{{ ({edition})}}{{ ({issue})}}. {{ {place}: }}{publisherOrContainer|s.n.}, {year}.{{ [Consult. {accessed}].}}{{ DOI {doiUrl}.}}{{ Disponível em: {urlIfNoDoi}.}}',
    webpage:
      '{authors} – *{title}*{{ ({edition})}}{{ ({issue})}}. {{ {place}: }}{publisherOrContainer|s.n.}, {year}.{{ [Consult. {accessed}].}}{{ DOI {doiUrl}.}}{{ Disponível em: {urlIfNoDoi}.}}',
    default:
      '{authors} – *{title}*{{ ({edition})}}{{ ({issue})}}. {{ {place}: }}{publisherOrContainer|s.n.}, {year}.{{ [Consult. {accessed}].}}{{ DOI {doiUrl}.}}{{ Disponível em: {urlIfNoDoi}.}}',
  },
};

const NP_405_PRESET: CitationStylePreset = {
  ...NP_ISO_690_PRESET,
  id: 'np-405',
  name: 'Norma Portuguesa Clássica (NP 405)',
  shortName: 'NP 405',
  description:
    'Formato tradicional português de monografias com dois pontos antes da página e Disponível em.',
  basedOnId: 'np-405',
  parentheticalExample: '(SILVA & COSTA, 2024: 45)',
  narrativeExample: 'Silva e Costa (2024: 45)',
  inline: {
    ...NP_ISO_690_PRESET.inline,
    twoAuthorsConnectorParenthetical: '&',
    locatorMode: 'strip-prefix',
    locatorSeparatorParenthetical: ': ',
    locatorSeparatorNarrative: ': ',
  },
};

const VANCOUVER_PRESET: CitationStylePreset = {
  id: 'vancouver',
  name: 'Vancouver / ICMJE (Biomédicas)',
  shortName: 'Vancouver',
  system: 'numerico',
  description:
    'Numeração sequencial por ordem de aparecimento no texto; abreviaturas de periódicos Medline na lista final.',
  isBuiltIn: true,
  basedOnId: 'vancouver',
  parentheticalExample: '(1)',
  narrativeExample: 'Silva et al. (1)',
  inline: {
    citationKind: 'numeric',
    parentheticalWrap: '()',
    numericNarrativeFormat: 'author-bracket',
    numericNarrativePrefix: '',
    parentheticalAuthorCase: 'normal',
    narrativeAuthorCase: 'normal',
    twoAuthorsConnectorParenthetical: 'e',
    twoAuthorsConnectorNarrative: 'e',
    threePlusJoinDelimiterParenthetical: ', ',
    threePlusConnectorParenthetical: 'e',
    threePlusOxfordCommaParenthetical: false,
    threePlusJoinDelimiterNarrative: ', ',
    threePlusConnectorNarrative: 'e',
    etAlThreshold: 3,
    etAlText: 'et al.',
    authorYearSeparator: ', ',
    locatorMode: 'keep-prefix',
    locatorSeparatorParenthetical: ', ',
    locatorSeparatorNarrative: ', ',
    apudLabel: 'apud',
  },
  bibliography: {
    sortOrder: 'cited-order',
    nameFormat: 'LAST_INITIALS_NODOT',
    maxAuthorsBeforeEtAl: 6,
    etAlDisplayCount: 6,
    etAlUseEllipsisLastAuthor: false,
    etAlText: 'et al',
    etAlCommaBefore: true,
    authorSeparator: ', ',
    twoAuthorsConnector: ', ',
    lastAuthorConnector: ', ',
    endAuthorsWithDot: true,
  },
  templates: {
    periodical:
      '{index}. {authorsDot} {title}. {containerOrFallback}. {year}{{;{volume}{{({issue})}}}}{{:{pages}}}.{{ doi:{doi}}}{{ Available from: {urlIfNoDoi}}}',
    chapter:
      '{index}. {authorsDot} {title}. In: {{ {editors}, }}{containerOrFallback}. {{ {place}: }}{publisher|Publisher}; {year}{{. p. {pages}}}.{{ doi:{doi}}}{{ Available from: {urlIfNoDoi}}}',
    book:
      '{index}. {authorsDot} {title}{{ [{edition}]}}. {{ {place}: }}{publisherOrContainer|Publisher}; {year}.{{ doi:{doi}}}{{ Available from: {urlIfNoDoi}}}',
    thesis:
      '{index}. {authorsDot} {title}{{ [{edition}]}}. {{ {place}: }}{publisherOrContainer|Publisher}; {year}.{{ doi:{doi}}}{{ Available from: {urlIfNoDoi}}}',
    webpage:
      '{index}. {authorsDot} {title}{{ [{edition}]}}. {{ {place}: }}{publisherOrContainer|Publisher}; {year}.{{ doi:{doi}}}{{ Available from: {urlIfNoDoi}}}',
    default:
      '{index}. {authorsDot} {title}{{ [{edition}]}}. {{ {place}: }}{publisherOrContainer|Publisher}; {year}.{{ doi:{doi}}}{{ Available from: {urlIfNoDoi}}}',
  },
};

const IEEE_PRESET: CitationStylePreset = {
  id: 'ieee',
  name: 'IEEE (Engenharia e Computação)',
  shortName: 'IEEE',
  system: 'numerico',
  description:
    'Numeração entre parênteses retos [1] por ordem de citação; iniciais antes do apelido na lista de referências.',
  isBuiltIn: true,
  basedOnId: 'ieee',
  parentheticalExample: '[1, p. 45]',
  narrativeExample: 'em [1]',
  inline: {
    ...VANCOUVER_PRESET.inline,
    parentheticalWrap: '[]',
    numericNarrativeFormat: 'in-bracket',
    numericNarrativePrefix: 'em ',
  },
  bibliography: {
    sortOrder: 'cited-order',
    nameFormat: 'INITIALS_DOT_LAST',
    maxAuthorsBeforeEtAl: 6,
    etAlDisplayCount: 1,
    etAlUseEllipsisLastAuthor: false,
    etAlText: 'et al.',
    etAlCommaBefore: false,
    authorSeparator: ', ',
    twoAuthorsConnector: ' and ',
    lastAuthorConnector: ', and ',
    endAuthorsWithDot: false,
  },
  templates: {
    periodical:
      '[{index}] {authors}, "{title}," *{containerOrFallback}*{{, vol. {volume}}}{{, no. {issue}}}{{, pp. {pages}}}, {edOrYear}{{, doi: {doi}}}{{, [Online]. Available: {urlIfNoDoi}}}.',
    chapter:
      '[{index}] {authors}, "{title}," in *{containerOrFallback}*{{, {place}}}{{: {publisher}}}, {year}{{, pp. {pages}}}{{, doi: {doi}}}{{, [Online]. Available: {urlIfNoDoi}}}.',
    book:
      '[{index}] {authors}, *{title}*{{, {edition}}}. {{ {place}: }}{publisherOrContainer|Publisher}, {year}{{, doi: {doi}}}{{, [Online]. Available: {urlIfNoDoi}}}.',
    thesis:
      '[{index}] {authors}, *{title}*{{, {edition}}}. {{ {place}: }}{publisherOrContainer|Publisher}, {year}{{, doi: {doi}}}{{, [Online]. Available: {urlIfNoDoi}}}.',
    webpage:
      '[{index}] {authors}, *{title}*{{, {edition}}}. {{ {place}: }}{publisherOrContainer|Publisher}, {year}{{, doi: {doi}}}{{, [Online]. Available: {urlIfNoDoi}}}.',
    default:
      '[{index}] {authors}, *{title}*{{, {edition}}}. {{ {place}: }}{publisherOrContainer|Publisher}, {year}{{, doi: {doi}}}{{, [Online]. Available: {urlIfNoDoi}}}.',
  },
};

const HARVARD_PRESET: CitationStylePreset = {
  id: 'harvard',
  name: 'Harvard (Cite Them Right — Autor-Data)',
  shortName: 'Harvard',
  system: 'autor-data',
  description:
    'Autor-data britânico sem & comercial na forma narrativa; anos sem parênteses nas referências ou com parênteses no estilo Cite Them Right.',
  isBuiltIn: true,
  basedOnId: 'harvard',
  parentheticalExample: '(Silva and Costa, 2024, p. 45)',
  narrativeExample: 'Silva e Costa (2024)',
  inline: {
    ...APA7_PRESET.inline,
    twoAuthorsConnectorParenthetical: 'and',
    twoAuthorsConnectorNarrative: 'e',
    threePlusConnectorParenthetical: 'and',
    threePlusOxfordCommaParenthetical: false,
    etAlThreshold: 3,
  },
  bibliography: {
    sortOrder: 'alphabetical',
    nameFormat: 'LAST_INITIALS_DOT',
    maxAuthorsBeforeEtAl: 3,
    etAlDisplayCount: 1,
    etAlUseEllipsisLastAuthor: false,
    etAlText: 'et al.',
    etAlCommaBefore: false,
    authorSeparator: ', ',
    twoAuthorsConnector: ' and ',
    lastAuthorConnector: ' and ',
    endAuthorsWithDot: false,
  },
  templates: {
    periodical:
      "{authors} ({year}) '{title}', *{containerOrFallback}*{{, {harvardNonJournalDate}}}{{, {volIssueCompact}}}{{, pp. {pages}}}.{{ Available at: {doiUrl}}}{{ Available at: {urlIfNoDoi}{{ (Accessed: {accessed})}}}}",
    chapter:
      "{authors} ({year}) '{title}', in {{ {editors} }}*{containerOrFallback}*. {{ {place}: }}{publisher|Publisher}{{, pp. {pages}}}.{{ Available at: {doiUrl}}}{{ Available at: {urlIfNoDoi}{{ (Accessed: {accessed})}}}}",
    book:
      '{authors} ({year}) *{title}*.{{ {edition}.}} {{ {place}: }}{publisherOrContainer|Publisher}.{{ Available at: {doiUrl}}}{{ Available at: {urlIfNoDoi}{{ (Accessed: {accessed})}}}}',
    thesis:
      '{authors} ({year}) *{title}*.{{ {edition}.}} {{ {place}: }}{publisherOrContainer|Publisher}.{{ Available at: {doiUrl}}}{{ Available at: {urlIfNoDoi}{{ (Accessed: {accessed})}}}}',
    webpage:
      '{authors} ({year}) *{title}*.{{ {edition}.}} {{ {place}: }}{publisherOrContainer|Publisher}.{{ Available at: {doiUrl}}}{{ Available at: {urlIfNoDoi}{{ (Accessed: {accessed})}}}}',
    default:
      '{authors} ({year}) *{title}*.{{ {edition}.}} {{ {place}: }}{publisherOrContainer|Publisher}.{{ Available at: {doiUrl}}}{{ Available at: {urlIfNoDoi}{{ (Accessed: {accessed})}}}}',
  },
};

const MLA_PRESET: CitationStylePreset = {
  id: 'mla',
  name: 'MLA 9.ª Edição (Humanidades)',
  shortName: 'MLA 9',
  system: 'autor-data',
  description:
    'Sistema autor-página sem vírgula nem ano no corpo do texto; prenome por extenso no 1.º autor.',
  isBuiltIn: true,
  basedOnId: 'mla',
  parentheticalExample: '(Silva and Costa 45)',
  narrativeExample: 'Silva e Costa (45)',
  inline: {
    citationKind: 'author-page',
    parentheticalWrap: '()',
    numericNarrativeFormat: 'author-bracket',
    numericNarrativePrefix: '',
    parentheticalAuthorCase: 'normal',
    narrativeAuthorCase: 'normal',
    twoAuthorsConnectorParenthetical: 'and',
    twoAuthorsConnectorNarrative: 'e',
    threePlusJoinDelimiterParenthetical: ', ',
    threePlusConnectorParenthetical: 'and',
    threePlusOxfordCommaParenthetical: true,
    threePlusJoinDelimiterNarrative: ', ',
    threePlusConnectorNarrative: 'e',
    etAlThreshold: 3,
    etAlText: 'et al.',
    authorYearSeparator: ' ',
    locatorMode: 'strip-prefix',
    locatorSeparatorParenthetical: ' ',
    locatorSeparatorNarrative: ' ',
    apudLabel: 'apud',
  },
  bibliography: {
    sortOrder: 'alphabetical',
    nameFormat: 'MLA_FIRST_INVERTED',
    maxAuthorsBeforeEtAl: 2,
    etAlDisplayCount: 1,
    etAlUseEllipsisLastAuthor: false,
    etAlText: 'et al.',
    etAlCommaBefore: true,
    authorSeparator: ', ',
    twoAuthorsConnector: ', and ',
    lastAuthorConnector: ', and ',
    endAuthorsWithDot: true,
  },
  templates: {
    periodical:
      '{authorsDot} "{title}." *{containerOrFallback}*{{, vol. {volume}}}{{, no. {issue}}}, {edOrYear}{{, pp. {pages}}}{{, {doiUrl}}}{{, {urlIfNoDoi}}}.{{ Accessed {accessed}.}}',
    chapter:
      '{authorsDot} "{title}." *{containerOrFallback}*{{, edited by {editors}}}{{, {publisher}}}, {year}{{, pp. {pages}}}{{, {doiUrl}}}{{, {urlIfNoDoi}}}.{{ Accessed {accessed}.}}',
    book:
      '{authorsDot} *{title}*. {{*{container}*, }}{{{publisher}, }}{year}{{, {doiUrl}}}{{, {urlIfNoDoi}}}.{{ Accessed {accessed}.}}',
    thesis:
      '{authorsDot} *{title}*. {{*{container}*, }}{{{publisher}, }}{year}{{, {doiUrl}}}{{, {urlIfNoDoi}}}.{{ Accessed {accessed}.}}',
    webpage:
      '{authorsDot} *{title}*. {{*{container}*, }}{{{publisher}, }}{year}{{, {doiUrl}}}{{, {urlIfNoDoi}}}.{{ Accessed {accessed}.}}',
    default:
      '{authorsDot} *{title}*. {{*{container}*, }}{{{publisher}, }}{year}{{, {doiUrl}}}{{, {urlIfNoDoi}}}.{{ Accessed {accessed}.}}',
  },
};

const CHICAGO_PRESET: CitationStylePreset = {
  id: 'chicago',
  name: 'Chicago (17.ª/18.ª ed. — Autor-Data)',
  shortName: 'Chicago',
  system: 'autor-data',
  description: 'Sem vírgula entre autor e ano nos parênteses; página após vírgula sem "p.".',
  isBuiltIn: true,
  basedOnId: 'chicago',
  parentheticalExample: '(Silva e Costa 2024, 45)',
  narrativeExample: 'Silva e Costa (2024, 45)',
  inline: {
    citationKind: 'author-date',
    parentheticalWrap: '()',
    numericNarrativeFormat: 'author-bracket',
    numericNarrativePrefix: '',
    parentheticalAuthorCase: 'normal',
    narrativeAuthorCase: 'normal',
    twoAuthorsConnectorParenthetical: 'e',
    twoAuthorsConnectorNarrative: 'e',
    threePlusJoinDelimiterParenthetical: ', ',
    threePlusConnectorParenthetical: 'e',
    threePlusOxfordCommaParenthetical: false,
    threePlusJoinDelimiterNarrative: ', ',
    threePlusConnectorNarrative: 'e',
    etAlThreshold: 4,
    etAlText: 'et al.',
    authorYearSeparator: ' ',
    locatorMode: 'strip-prefix',
    locatorSeparatorParenthetical: ', ',
    locatorSeparatorNarrative: ', ',
    apudLabel: 'apud',
  },
  bibliography: {
    sortOrder: 'alphabetical',
    nameFormat: 'LAST_FIRST',
    maxAuthorsBeforeEtAl: 99,
    etAlDisplayCount: 1,
    etAlUseEllipsisLastAuthor: false,
    etAlText: 'et al.',
    etAlCommaBefore: false,
    authorSeparator: ', ',
    twoAuthorsConnector: ', e ',
    lastAuthorConnector: ', e ',
    endAuthorsWithDot: true,
  },
  templates: {
    periodical:
      '{authorsDot} {year}. "{title}." *{containerOrFallback}*{{, {edition}}}{{ {volume}{{, n.º {issue}}}}}{{: {pages}}}.{{ {doiUrl}}}{{ {urlIfNoDoi}}}',
    chapter:
      '{authorsDot} {year}. "{title}." Em *{containerOrFallback}*{{, org. {editors}}}{{, {pages}}}. {{ {place}: }}{publisher}.{{ {doiUrl}}}{{ {urlIfNoDoi}}}',
    book:
      '{authorsDot} {year}. *{title}*. {{ {place}: }}{publisherOrContainer}.{{ {doiUrl}}}{{ {urlIfNoDoi}}}',
    thesis:
      '{authorsDot} {year}. *{title}*. {{ {place}: }}{publisherOrContainer}.{{ {doiUrl}}}{{ {urlIfNoDoi}}}',
    webpage:
      '{authorsDot} {year}. *{title}*. {{ {place}: }}{publisherOrContainer}.{{ {doiUrl}}}{{ {urlIfNoDoi}}}',
    default:
      '{authorsDot} {year}. *{title}*. {{ {place}: }}{publisherOrContainer}.{{ {doiUrl}}}{{ {urlIfNoDoi}}}',
  },
};

export const BUILT_IN_CITATION_STYLE_PRESETS: CitationStylePreset[] = [
  APA7_PRESET,
  APA6_PRESET,
  ABNT_2023_PRESET,
  ABNT_2002_PRESET,
  NP_ISO_690_PRESET,
  NP_405_PRESET,
  VANCOUVER_PRESET,
  IEEE_PRESET,
  HARVARD_PRESET,
  MLA_PRESET,
  CHICAGO_PRESET,
];

export function cloneCitationStylePreset(
  source: CitationStylePreset,
  overrides?: Partial<Pick<CitationStylePreset, 'id' | 'name' | 'shortName' | 'description'>>
): CitationStylePreset {
  const ts = Date.now();
  return {
    ...source,
    id: overrides?.id || `cite-custom-${ts}`,
    name: overrides?.name || `${source.shortName} (Personalizado)`,
    shortName: overrides?.shortName || `${source.shortName} Custom`,
    description: overrides?.description || source.description,
    isBuiltIn: false,
    basedOnId: source.basedOnId || (source.isBuiltIn ? (source.id as BuiltInCitationStyleId) : undefined),
    inline: { ...source.inline },
    bibliography: { ...source.bibliography },
    templates: {
      ...source.templates,
      typeOverrides: source.templates.typeOverrides ? { ...source.templates.typeOverrides } : undefined,
    },
    updatedAt: ts,
  };
}

export function createBlankCitationStylePreset(name = 'Nova Norma de Citação'): CitationStylePreset {
  return cloneCitationStylePreset(APA7_PRESET, {
    id: `cite-custom-${Date.now()}`,
    name,
    shortName: 'Minha Norma',
    description: 'Norma personalizada definida manualmente na Oficina de Regras de Citação.',
  });
}

export function normalizeCitationStylePreset(
  raw: Partial<CitationStylePreset>
): CitationStylePreset {
  const base =
    BUILT_IN_CITATION_STYLE_PRESETS.find((b) => b.id === raw.basedOnId) ||
    BUILT_IN_CITATION_STYLE_PRESETS[0];
  return {
    ...base,
    ...raw,
    id: raw.id && String(raw.id).trim() ? String(raw.id).trim() : `cite-custom-${Date.now()}`,
    name: raw.name && String(raw.name).trim() ? String(raw.name).trim() : 'Norma Personalizada',
    shortName:
      raw.shortName && String(raw.shortName).trim()
        ? String(raw.shortName).trim()
        : String(raw.name || 'Custom').slice(0, 18),
    system: raw.inline?.citationKind === 'numeric' ? 'numerico' : raw.system || 'autor-data',
    description: raw.description ?? base.description,
    isBuiltIn: false,
    inline: { ...base.inline, ...(raw.inline || {}) },
    bibliography: { ...base.bibliography, ...(raw.bibliography || {}) },
    templates: {
      ...base.templates,
      ...(raw.templates || {}),
      typeOverrides: raw.templates?.typeOverrides
        ? { ...raw.templates.typeOverrides }
        : undefined,
    },
    updatedAt: raw.updatedAt || Date.now(),
  };
}

export function computePresetExamples(preset: CitationStylePreset): {
  parentheticalExample: string;
  narrativeExample: string;
} {
  const sampleRef: CslReference = {
    id: 'sample-preview',
    citeKey: 'silva2024',
    type: 'article-journal',
    title: 'Metodologia de Investigação Científica',
    containerTitle: 'Revista Académica',
    authors: [
      { family: 'Silva', given: 'Ana' },
      { family: 'Costa', given: 'Pedro' },
    ],
    issuedYear: '2024',
    volume: '12',
    issue: '1',
    pages: '45–60',
    addedAt: 0,
  };
  return {
    parentheticalExample: formatInlineCitationFromPreset(sampleRef, preset, {
      mode: 'parenthetical',
      locator: '45',
      numericIndex: 1,
    }),
    narrativeExample: formatInlineCitationFromPreset(sampleRef, preset, {
      mode: 'narrative',
      locator: '45',
      numericIndex: 1,
    }),
  };
}

export function parseImportedCitationStyleJson(raw: string): CitationStylePreset | null {
  try {
    const parsed = JSON.parse(raw) as Partial<CitationStylePreset>;
    if (!parsed || typeof parsed !== 'object') return null;
    if (!parsed.name || !parsed.inline || !parsed.bibliography || !parsed.templates) {
      return null;
    }
    const normalized = normalizeCitationStylePreset({
      ...parsed,
      id: `cite-custom-${Date.now()}`,
      isBuiltIn: false,
    });
    return normalized;
  } catch {
    return null;
  }
}
