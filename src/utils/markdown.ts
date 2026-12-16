import type { DocumentMeta, ParagraphPrecisionProps, TextAlignMode, WorkModeId } from '../types/editor';

const VALID_WORK_MODES: readonly WorkModeId[] = [
  'web',
  'artigo-cientifico',
  'monografia',
  'dissertacao',
  'tese',
  'tese-artigos',
  'projeto-pesquisa',
  'relatorio-tecnico',
  'protocolo-revisao',
  'relato-caso',
  'resumo-expandido',
  'livre',
];

export function slugify(input: string): string {
  return (input || 'sem-titulo')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'sem-titulo';
}

export function buildFilename(meta: DocumentMeta): string {
  const slug = slugify(meta.title);
  if (meta.output === 'jekyll') {
    const datePart = (meta.date || '').slice(0, 10).match(/^\d{4}-\d{2}-\d{2}$/)
      ? meta.date.slice(0, 10)
      : new Date().toISOString().slice(0, 10);
    return `${datePart}-${slug}.md`;
  }
  return `${slug}.md`;
}

function escapeYamlString(val: string): string {
  if (!val) return '""';
  if (/[:#{}[\],&*!|>'"%@`]/.test(val) || val.trim() !== val) {
    return `"${val.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`;
  }
  return val;
}

export function generateFrontMatter(meta: DocumentMeta): string {
  const lines: string[] = ['---'];
  lines.push(`layout: ${meta.layout || 'post'}`);
  lines.push(`title: ${escapeYamlString(meta.title || '')}`);
  if (meta.subtitle) lines.push(`subtitle: ${escapeYamlString(meta.subtitle)}`);
  if (meta.date) lines.push(`date: ${meta.date}`);
  if (meta.image) lines.push(`image: ${escapeYamlString(meta.image)}`);
  if (meta.caption) lines.push(`caption: ${escapeYamlString(meta.caption)}`);
  if (meta.tags && meta.tags.length > 0) {
    lines.push('tags:');
    for (const t of meta.tags) {
      lines.push(`  - ${escapeYamlString(t)}`);
    }
  } else {
    lines.push('tags: []');
  }
  lines.push(`category: ${escapeYamlString(meta.category || 'Geral')}`);
  lines.push(`comments: ${meta.comments ? 'true' : 'false'}`);
  if (meta.author) lines.push(`author: ${escapeYamlString(meta.author)}`);
  if (meta.author_bio) lines.push(`author_bio: ${escapeYamlString(meta.author_bio)}`);
  lines.push(`output: ${meta.output || 'free'}`);
  if (meta.mode && VALID_WORK_MODES.includes(meta.mode)) {
    lines.push(`mode: ${meta.mode}`);
  }
  lines.push('---');
  return lines.join('\n');
}

function unquoteYaml(val: string): string {
  const trimmed = val.trim();
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
  ) {
    return trimmed.slice(1, -1).replace(/\\"/g, '"').replace(/\\\\/g, '\\');
  }
  return trimmed;
}

export function parseFrontMatter(
  raw: string,
  fallback: DocumentMeta
): { meta: DocumentMeta; body: string } {
  const match = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
  if (!match) {
    return { meta: { ...fallback }, body: raw };
  }
  const yamlBlock = match[1];
  const body = match[2] ?? '';
  const meta: DocumentMeta = { ...fallback, tags: [] };

  const lines = yamlBlock.split(/\r?\n/);
  let currentListKey: string | null = null;

  for (const line of lines) {
    if (/^\s*-\s+/.test(line) && currentListKey === 'tags') {
      const item = unquoteYaml(line.replace(/^\s*-\s+/, ''));
      if (item) meta.tags.push(item);
      continue;
    }
    const kv = line.match(/^([a-zA-Z0-9_]+)\s*:\s*(.*)$/);
    if (!kv) continue;
    currentListKey = null;
    const key = kv[1];
    const val = kv[2].trim();

    if (key === 'tags') {
      if (val === '[]' || val === '') {
        currentListKey = val === '' ? 'tags' : null;
      } else if (val.startsWith('[') && val.endsWith(']')) {
        meta.tags = val
          .slice(1, -1)
          .split(',')
          .map((s) => unquoteYaml(s))
          .filter(Boolean);
      } else {
        meta.tags = [unquoteYaml(val)];
      }
      continue;
    }

    const clean = unquoteYaml(val);
    switch (key) {
      case 'layout':
        meta.layout = clean === 'page' ? 'page' : 'post';
        break;
      case 'title':
        meta.title = clean;
        break;
      case 'subtitle':
        meta.subtitle = clean;
        break;
      case 'date':
        meta.date = clean;
        break;
      case 'image':
        meta.image = clean;
        break;
      case 'caption':
        meta.caption = clean;
        break;
      case 'category':
        meta.category = clean || 'Geral';
        break;
      case 'comments':
        meta.comments = clean !== 'false';
        break;
      case 'author':
        meta.author = clean;
        break;
      case 'author_bio':
        meta.author_bio = clean;
        break;
      case 'output':
        meta.output = clean === 'jekyll' ? 'jekyll' : 'free';
        break;
      case 'mode':
        if (VALID_WORK_MODES.includes(clean as WorkModeId)) {
          meta.mode = clean as WorkModeId;
        }
        break;
    }
  }
  return { meta, body };
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function sanitizeFontFamilyName(raw: string): string {
  const first = (raw || '').split(',')[0]?.trim().replace(/^["']|["']$/g, '') || '';
  const cleaned = first.replace(/[<>"'&;`]/g, '').trim();
  return cleaned.length > 0 && cleaned.length <= 80 ? cleaned : '';
}

function buildSafeFontSpanAttrs(attrsStr: string): string | null {
  const dfMatch = /data-font-size="([0-9]+(?:\.[0-9]+)?)"/i.exec(attrsStr);
  const stSizeMatch = /font-size:\s*([0-9]+(?:\.[0-9]+)?)pt/i.exec(attrsStr);
  const pt = Number(dfMatch?.[1] || stSizeMatch?.[1]);
  const validPt = Number.isFinite(pt) && pt >= 6 && pt <= 96 ? pt : null;

  const ffAttrMatch = /data-font-family="([^"]*)"/i.exec(attrsStr);
  const stFamilyMatch = /font-family:\s*([^;"]+)/i.exec(attrsStr);
  const fam = sanitizeFontFamilyName(ffAttrMatch?.[1] || stFamilyMatch?.[1] || '');

  if (!validPt && !fam) return null;
  const parts: string[] = [];
  const styles: string[] = [];
  if (fam) {
    parts.push(`data-font-family="${fam}"`);
    styles.push(`font-family: ${fam}`);
  }
  if (validPt) {
    parts.push(`data-font-size="${validPt}"`);
    styles.push(`font-size: ${validPt}pt`);
  }
  parts.push(`style="${styles.join('; ')};"`);
  return parts.join(' ');
}

function renderInlineMarkdown(text: string): string {
  // Protect safe inline font spans (font-family / font-size) before escaping HTML
  const fsTags: string[] = [];
  let safeOpenDepth = 0;
  const withFsTokens = text.replace(/<\/?span\b([^>]*)>/gi, (full, attrs: string) => {
    if (/^<\/span/i.test(full)) {
      if (safeOpenDepth > 0) {
        safeOpenDepth--;
        return '@@FS_CLOSE@@';
      }
      return full;
    }
    const built = buildSafeFontSpanAttrs(attrs || '');
    if (built) {
      const idx = fsTags.length;
      fsTags.push(`<span ${built}>`);
      safeOpenDepth++;
      return `@@FS_OPEN_${idx}@@`;
    }
    return full;
  });

  let out = escapeHtml(withFsTokens);

  // Protect inline code spans first
  const codeSlots: string[] = [];
  out = out.replace(/`([^`]+)`/g, (_m, code) => {
    const idx = codeSlots.length;
    codeSlots.push(`<code>${code}</code>`);
    return `@@CODE_${idx}@@`;
  });

  // Images ![alt](url) or ![alt](url){width=420}
  out = out.replace(/!\[([^\]]*)\]\(([^)\s]+)\)(?:\{width=(\d+)(?:px)?\})?/g, (_m, alt, url, widthStr) => {
    const wNum = widthStr ? parseInt(widthStr, 10) : NaN;
    if (Number.isFinite(wNum) && wNum >= 40) {
      return `<img src="${url}" alt="${alt}" data-width="${wNum}" style="width: ${wNum}px; height: auto;" />`;
    }
    return `<img src="${url}" alt="${alt}" />`;
  });

  // Links [label](url)
  out = out.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_m, label, url) => {
    return `<a href="${url}" target="_blank" rel="noopener noreferrer">${label}</a>`;
  });

  // Bold **text**
  out = out.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  // Italic *text*
  out = out.replace(/(^|[^*])\*([^*]+)\*(?!\*)/g, '$1<em>$2</em>');
  // Strikethrough ~~text~~
  out = out.replace(/~~([^~]+)~~/g, '<del>$1</del>');
  // Underline __text__
  out = out.replace(/__([^_]+)__/g, '<u>$1</u>');

  // Pandoc cross-references [@fig:id] / [@tbl:id] (must run before generic [@key])
  out = out.replace(/\[@(fig|tbl):([a-zA-Z0-9_:-]+)\]/g, (_m, kind, id) => {
    const tType = kind === 'tbl' ? 'table' : 'figure';
    const label = tType === 'table' ? `Tabela (${id})` : `Figura (${id})`;
    return `<span data-type="cross-ref" data-target-type="${tType}" data-target-id="${id}" class="pm-crossref-chip">${label}</span>`;
  });

  // Pandoc citations [@key] or [@key, p. 12]
  out = out.replace(/\[@([a-zA-Z0-9_:-]+)(?:,\s*([^\]]+))?\]/g, (_m, key, loc) => {
    const locAttr = loc ? ` data-locator="${loc}"` : '';
    const label = loc ? `(@${key}, ${loc})` : `(@${key})`;
    return `<span data-type="citation" data-cite-key="${key}" data-mode="parenthetical"${locAttr}>${label}</span>`;
  });

  // Inline footnotes [^note]
  out = out.replace(/\[\^([^\]]+)\]/g, (_m, note) => {
    return `<sup data-type="footnote" data-note="${note}">[*]</sup>`;
  });

  // Inline LaTeX $...$
  out = out.replace(/(^|[^\\$])\$([^$\n]+)\$/g, (_m, prefix, latex) => {
    return `${prefix}<span data-type="equation" data-display="false" data-latex="${latex}">$${latex}$</span>`;
  });

  // Restore inline code
  out = out.replace(/@@CODE_(\d+)@@/g, (_m, idx) => codeSlots[Number(idx)] ?? '');

  // Restore safe font spans
  out = out
    .replace(/@@FS_OPEN_(\d+)@@/g, (_m, idx) => fsTags[Number(idx)] ?? '')
    .replace(/@@FS_CLOSE@@/g, '</span>');

  return out;
}

function isTableSeparator(line: string): boolean {
  return /^\s*\|?(\s*:?-+:?\s*\|)+\s*:?-+:?\s*\|?\s*$/.test(line);
}

function splitTableRow(line: string): string[] {
  const trimmed = line.trim().replace(/^\|/, '').replace(/\|$/, '');
  return trimmed.split('|').map((c) => c.trim());
}

function parseNumCss(raw: string, suffix: string): number | null {
  if (!raw) return null;
  const rx = suffix
    ? new RegExp(`^(-?[0-9]+(?:\\.[0-9]+)?)\\s*${suffix}$`, 'i')
    : /^(-?[0-9]+(?:\.[0-9]+)?)$/;
  const m = rx.exec(raw.trim());
  if (!m) return null;
  const n = Number(m[1]);
  return Number.isFinite(n) ? n : null;
}

function sanitizePrecisionObj(raw: Record<string, unknown>): ParagraphPrecisionProps | null {
  const out: ParagraphPrecisionProps = {};
  const align = raw.textAlign;
  if (align === 'left' || align === 'center' || align === 'right' || align === 'justify') {
    out.textAlign = align;
  }
  const numKeys: (keyof Omit<ParagraphPrecisionProps, 'textAlign'>)[] = [
    'lineHeight',
    'spaceBeforePt',
    'spaceAfterPt',
    'firstLineIndentCm',
    'leftIndentCm',
    'rightIndentCm',
    'letterSpacingEm',
  ];
  for (const k of numKeys) {
    const val = raw[k];
    if (typeof val === 'number' && Number.isFinite(val)) {
      out[k] = val;
    }
  }
  return Object.keys(out).length > 0 ? out : null;
}

function precisionToHtmlAttrString(p: ParagraphPrecisionProps | null): string {
  if (!p) return '';
  const styles: string[] = [];
  const dataAttrs: string[] = [];
  if (p.textAlign) styles.push(`text-align: ${p.textAlign}`);
  if (typeof p.lineHeight === 'number') {
    styles.push(`line-height: ${p.lineHeight}`);
    dataAttrs.push(`data-line-height="${p.lineHeight}"`);
  }
  if (typeof p.spaceBeforePt === 'number') {
    styles.push(`margin-top: ${p.spaceBeforePt}pt`);
    dataAttrs.push(`data-space-before="${p.spaceBeforePt}"`);
  }
  if (typeof p.spaceAfterPt === 'number') {
    styles.push(`margin-bottom: ${p.spaceAfterPt}pt`);
    dataAttrs.push(`data-space-after="${p.spaceAfterPt}"`);
  }
  if (typeof p.firstLineIndentCm === 'number') {
    styles.push(`text-indent: ${p.firstLineIndentCm}cm`);
    dataAttrs.push(`data-first-indent="${p.firstLineIndentCm}"`);
  }
  if (typeof p.leftIndentCm === 'number') {
    styles.push(`padding-left: ${p.leftIndentCm}cm`);
    dataAttrs.push(`data-left-indent="${p.leftIndentCm}"`);
  }
  if (typeof p.rightIndentCm === 'number') {
    styles.push(`padding-right: ${p.rightIndentCm}cm`);
    dataAttrs.push(`data-right-indent="${p.rightIndentCm}"`);
  }
  if (typeof p.letterSpacingEm === 'number') {
    styles.push(`letter-spacing: ${p.letterSpacingEm}em`);
    dataAttrs.push(`data-letter-spacing="${p.letterSpacingEm}"`);
  }
  const parts = [...dataAttrs];
  if (styles.length > 0) parts.push(`style="${styles.join('; ')};"`);
  return parts.length > 0 ? ` ${parts.join(' ')}` : '';
}

function extractBlockPrecisionFromEl(el: HTMLElement): ParagraphPrecisionProps | null {
  const alignRaw = (el.style?.textAlign || '').trim();
  const textAlign =
    alignRaw === 'left' || alignRaw === 'center' || alignRaw === 'right' || alignRaw === 'justify'
      ? (alignRaw as TextAlignMode)
      : undefined;
  const lineHeight =
    parseNumCss(el.getAttribute('data-line-height') || '', '') ??
    parseNumCss(el.style?.lineHeight || '', '');
  const spaceBeforePt =
    parseNumCss(el.getAttribute('data-space-before') || '', '') ??
    parseNumCss(el.style?.marginTop || '', 'pt');
  const spaceAfterPt =
    parseNumCss(el.getAttribute('data-space-after') || '', '') ??
    parseNumCss(el.style?.marginBottom || '', 'pt');
  const firstLineIndentCm =
    parseNumCss(el.getAttribute('data-first-indent') || '', '') ??
    parseNumCss(el.style?.textIndent || '', 'cm');
  const leftIndentCm =
    parseNumCss(el.getAttribute('data-left-indent') || '', '') ??
    parseNumCss(el.style?.paddingLeft || '', 'cm');
  const rightIndentCm =
    parseNumCss(el.getAttribute('data-right-indent') || '', '') ??
    parseNumCss(el.style?.paddingRight || '', 'cm');
  const letterSpacingEm =
    parseNumCss(el.getAttribute('data-letter-spacing') || '', '') ??
    parseNumCss(el.style?.letterSpacing || '', 'em');

  return sanitizePrecisionObj({
    textAlign,
    lineHeight,
    spaceBeforePt,
    spaceAfterPt,
    firstLineIndentCm,
    leftIndentCm,
    rightIndentCm,
    letterSpacingEm,
  });
}

function extractBlockPrecisionFromAttrsStr(attrs: string): ParagraphPrecisionProps | null {
  if (!attrs) return null;
  const pickData = (name: string): number | null => {
    const m = new RegExp(`${name}="(-?[0-9]+(?:\\.[0-9]+)?)"`, 'i').exec(attrs);
    return m ? Number(m[1]) : null;
  };
  const alignM = /text-align:\s*(left|center|right|justify)/i.exec(attrs);
  const styleVal = (prop: string, unit: string): number | null => {
    const rx = unit
      ? new RegExp(`${prop}:\\s*(-?[0-9]+(?:\\.[0-9]+)?)\\s*${unit}`, 'i')
      : new RegExp(`${prop}:\\s*(-?[0-9]+(?:\\.[0-9]+)?)`, 'i');
    const m = rx.exec(attrs);
    return m ? Number(m[1]) : null;
  };
  return sanitizePrecisionObj({
    textAlign: alignM?.[1]?.toLowerCase(),
    lineHeight: pickData('data-line-height') ?? styleVal('line-height', ''),
    spaceBeforePt: pickData('data-space-before') ?? styleVal('margin-top', 'pt'),
    spaceAfterPt: pickData('data-space-after') ?? styleVal('margin-bottom', 'pt'),
    firstLineIndentCm: pickData('data-first-indent') ?? styleVal('text-indent', 'cm'),
    leftIndentCm: pickData('data-left-indent') ?? styleVal('padding-left', 'cm'),
    rightIndentCm: pickData('data-right-indent') ?? styleVal('padding-right', 'cm'),
    letterSpacingEm: pickData('data-letter-spacing') ?? styleVal('letter-spacing', 'em'),
  });
}

function formatPstyleComment(p: ParagraphPrecisionProps | null): string {
  return p ? `<!-- pstyle:${JSON.stringify(p)} -->\n` : '';
}

export function markdownToHtml(md: string): string {
  const lines = (md || '').replace(/\r\n/g, '\n').split('\n');
  const blocks: string[] = [];
  let i = 0;
  let pendingPstyle: ParagraphPrecisionProps | null = null;
  let pendingTableMeta: { id?: string; caption?: string } | null = null;
  let pendingFigId: string | null = null;

  while (i < lines.length) {
    const line = lines[i];

    // Blank line
    if (!line.trim()) {
      i++;
      continue;
    }

    // Per-paragraph / heading precision metadata comment
    const pstyleMatch = line.match(/^\s*<!--\s*pstyle:(\{.*\})\s*-->\s*$/i);
    if (pstyleMatch) {
      try {
        const parsed = JSON.parse(pstyleMatch[1]) as Record<string, unknown>;
        pendingPstyle = sanitizePrecisionObj(parsed);
      } catch {
        pendingPstyle = null;
      }
      i++;
      continue;
    }

    // Table caption & ID metadata comment
    const tblMetaMatch = line.match(/^\s*<!--\s*tbl-meta:(\{.*\})\s*-->\s*$/i);
    if (tblMetaMatch) {
      try {
        const parsed = JSON.parse(tblMetaMatch[1]) as { id?: string; caption?: string };
        pendingTableMeta = {
          id: typeof parsed.id === 'string' ? parsed.id : undefined,
          caption: typeof parsed.caption === 'string' ? parsed.caption : undefined,
        };
      } catch {
        pendingTableMeta = null;
      }
      i++;
      continue;
    }

    // Figure ID metadata comment
    const figMetaMatch = line.match(/^\s*<!--\s*fig-meta:(\{.*\})\s*-->\s*$/i);
    if (figMetaMatch) {
      try {
        const parsed = JSON.parse(figMetaMatch[1]) as { id?: string };
        pendingFigId = typeof parsed.id === 'string' ? parsed.id : null;
      } catch {
        pendingFigId = null;
      }
      i++;
      continue;
    }

    // Fenced code block
    const fenceMatch = line.match(/^```([a-zA-Z0-9_-]*)\s*$/);
    if (fenceMatch) {
      const lang = fenceMatch[1] || '';
      const codeLines: string[] = [];
      i++;
      while (i < lines.length && !/^```\s*$/.test(lines[i])) {
        codeLines.push(lines[i]);
        i++;
      }
      i++; // skip closing fence
      const langAttr = lang ? ` data-lang="${escapeHtml(lang)}"` : '';
      blocks.push(`<pre${langAttr}><code>${escapeHtml(codeLines.join('\n'))}</code></pre>`);
      continue;
    }

    // Explicit page break
    if (/^\s*\\newpage\s*$/i.test(line) || /^\s*<!--\s*pagebreak\s*-->\s*$/i.test(line)) {
      blocks.push('<div data-type="page-break" class="page-break-marker">Quebra de página</div>');
      i++;
      continue;
    }

    // Display equation block $$...$$
    if (/^\s*\$\$/.test(line)) {
      const single = line.trim().match(/^\$\$(.+)\$\$$/);
      if (single) {
        blocks.push(
          `<div data-type="equation" data-display="true" data-latex="${escapeHtml(single[1].trim())}" data-label="">$$${escapeHtml(single[1].trim())}$$</div>`
        );
        i++;
        continue;
      }
      const eqLines: string[] = [];
      i++;
      while (i < lines.length && !/^\s*\$\$\s*$/.test(lines[i])) {
        eqLines.push(lines[i]);
        i++;
      }
      i++;
      const latex = eqLines.join('\n').trim();
      blocks.push(
        `<div data-type="equation" data-display="true" data-latex="${escapeHtml(latex)}" data-label="">$$${escapeHtml(latex)}$$</div>`
      );
      continue;
    }

    // Horizontal rule
    if (/^\s*(---|\*\*\*|___)\s*$/.test(line)) {
      blocks.push('<hr />');
      i++;
      continue;
    }

    // Headings H1..H6
    const hMatch = line.match(/^(#{1,6})\s+(.+)$/);
    if (hMatch) {
      const lvl = hMatch[1].length;
      const attrStr = precisionToHtmlAttrString(pendingPstyle);
      pendingPstyle = null;
      blocks.push(`<h${lvl}${attrStr}>${renderInlineMarkdown(hMatch[2].trim())}</h${lvl}>`);
      i++;
      continue;
    }

    // GFM Table
    if (line.includes('|') && i + 1 < lines.length && isTableSeparator(lines[i + 1])) {
      const headers = splitTableRow(line);
      i += 2;
      const rows: string[][] = [];
      while (i < lines.length && lines[i].includes('|') && lines[i].trim() !== '') {
        rows.push(splitTableRow(lines[i]));
        i++;
      }
      const thead = `<thead><tr>${headers.map((h) => `<th>${renderInlineMarkdown(h)}</th>`).join('')}</tr></thead>`;
      const tbody =
        rows.length > 0
          ? `<tbody>${rows
              .map(
                (r) =>
                  `<tr>${headers
                    .map((_, ci) => `<td>${renderInlineMarkdown(r[ci] ?? '')}</td>`)
                    .join('')}</tr>`
              )
              .join('')}</tbody>`
          : '';
      const tblAttrs = [
        pendingTableMeta?.id ? `data-table-id="${escapeHtml(pendingTableMeta.id)}"` : '',
        pendingTableMeta?.caption ? `data-caption="${escapeHtml(pendingTableMeta.caption)}"` : '',
      ]
        .filter(Boolean)
        .join(' ');
      pendingTableMeta = null;
      blocks.push(`<table${tblAttrs ? ` ${tblAttrs}` : ''}>${thead}${tbody}</table>`);
      continue;
    }

    // Blockquote
    if (/^\s*>\s?/.test(line)) {
      const quoteLines: string[] = [];
      while (i < lines.length && /^\s*>\s?/.test(lines[i])) {
        quoteLines.push(lines[i].replace(/^\s*>\s?/, ''));
        i++;
      }
      blocks.push(`<blockquote><p>${renderInlineMarkdown(quoteLines.join(' '))}</p></blockquote>`);
      continue;
    }

    // Task list
    if (/^\s*[-*]\s+\[( |x|X)\]\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*[-*]\s+\[( |x|X)\]\s+/.test(lines[i])) {
        const m = lines[i].match(/^\s*[-*]\s+\[( |x|X)\]\s+(.*)$/);
        if (m) {
          const checked = m[1].toLowerCase() === 'x';
          items.push(
            `<li><input type="checkbox"${checked ? ' checked' : ''} /><span>${renderInlineMarkdown(m[2])}</span></li>`
          );
        }
        i++;
      }
      blocks.push(`<ul class="task-list">${items.join('')}</ul>`);
      continue;
    }

    // Unordered or Ordered list (supports nested 2-space indentation)
    if (/^\s*([-*+]|\d+\.)\s+/.test(line) && !/^\s*[-*]\s+\[( |x|X)\]/.test(line)) {
      const listLines: { indent: number; ordered: boolean; text: string }[] = [];
      while (
        i < lines.length &&
        /^\s*([-*+]|\d+\.)\s+/.test(lines[i]) &&
        !/^\s*[-*]\s+\[( |x|X)\]/.test(lines[i])
      ) {
        const raw = lines[i];
        const m = raw.match(/^(\s*)([-*+]|\d+\.)\s+(.*)$/);
        if (m) {
          listLines.push({
            indent: m[1].replace(/\t/g, '  ').length,
            ordered: /^\d+\./.test(m[2]),
            text: m[3],
          });
        }
        i++;
      }

      const buildListHtml = (
        items: { indent: number; ordered: boolean; text: string }[],
        startIdx: number,
        baseIndent: number
      ): { html: string; nextIdx: number } => {
        const ordered = items[startIdx].ordered;
        const tag = ordered ? 'ol' : 'ul';
        let idx = startIdx;
        const liParts: string[] = [];

        while (idx < items.length) {
          const item = items[idx];
          if (item.indent < baseIndent) break;
          if (item.indent > baseIndent) {
            const nested = buildListHtml(items, idx, item.indent);
            if (liParts.length > 0) {
              liParts[liParts.length - 1] = liParts[liParts.length - 1].replace(
                /<\/li>$/,
                `${nested.html}</li>`
              );
            } else {
              liParts.push(`<li>${nested.html}</li>`);
            }
            idx = nested.nextIdx;
            continue;
          }
          if (item.ordered !== ordered) break;
          liParts.push(`<li>${renderInlineMarkdown(item.text)}</li>`);
          idx++;
        }
        return { html: `<${tag}>${liParts.join('')}</${tag}>`, nextIdx: idx };
      };

      let cursor = 0;
      while (cursor < listLines.length) {
        const res = buildListHtml(listLines, cursor, listLines[cursor].indent);
        blocks.push(res.html);
        cursor = res.nextIdx;
      }
      continue;
    }

    // Paragraph (collect contiguous lines until blank or block start)
    const paraLines: string[] = [];
    while (
      i < lines.length &&
      lines[i].trim() !== '' &&
      !/^```/.test(lines[i]) &&
      !/^#{1,6}\s+/.test(lines[i]) &&
      !/^\s*(---|\*\*\*|___)\s*$/.test(lines[i]) &&
      !/^\s*<!--\s*(?:pstyle:|pagebreak)/i.test(lines[i]) &&
      !/^\s*>\s?/.test(lines[i]) &&
      !/^\s*[-*+]\s+/.test(lines[i]) &&
      !/^\s*\d+\.\s+/.test(lines[i])
    ) {
      paraLines.push(lines[i].trim());
      i++;
    }
    if (paraLines.length > 0) {
      const attrStr = precisionToHtmlAttrString(pendingPstyle);
      const figIdAttr = pendingFigId ? ` data-figure-id="${escapeHtml(pendingFigId)}"` : '';
      pendingPstyle = null;
      pendingFigId = null;
      pendingTableMeta = null;
      blocks.push(`<p${attrStr}${figIdAttr}>${renderInlineMarkdown(paraLines.join(' '))}</p>`);
    } else {
      pendingPstyle = null;
      pendingFigId = null;
      pendingTableMeta = null;
    }
  }

  return blocks.join('\n') || '<p><br></p>';
}

// Recursive DOM walker for HTML -> GFM Markdown
function inlineChildrenToMd(node: Node): string {
  let out = '';
  node.childNodes.forEach((child) => {
    out += inlineNodeToMd(child);
  });
  return out;
}

function inlineNodeToMd(node: Node): string {
  if (node.nodeType === 3) {
    // Text node
    return (node.textContent || '').replace(/\u00a0/g, ' ');
  }
  if (node.nodeType !== 1) return '';
  const el = node as HTMLElement;
  const tag = el.tagName.toLowerCase();

  switch (tag) {
    case 'br':
      return '\n';
    case 'strong':
    case 'b': {
      const inner = inlineChildrenToMd(el).trim();
      return inner ? `**${inner}**` : '';
    }
    case 'em':
    case 'i': {
      const inner = inlineChildrenToMd(el).trim();
      return inner ? `*${inner}*` : '';
    }
    case 'u': {
      const inner = inlineChildrenToMd(el).trim();
      return inner ? `__${inner}__` : '';
    }
    case 'del':
    case 's':
    case 'strike': {
      const inner = inlineChildrenToMd(el).trim();
      return inner ? `~~${inner}~~` : '';
    }
    case 'code': {
      const inner = el.textContent || '';
      return inner ? `\`${inner}\`` : '';
    }
    case 'a': {
      const href = el.getAttribute('href') || '';
      const label = inlineChildrenToMd(el).trim() || href;
      return href ? `[${label}](${href})` : label;
    }
    case 'img': {
      const src = el.getAttribute('src') || '';
      const alt = el.getAttribute('alt') || '';
      const rawW =
        el.getAttribute('data-width') ||
        el.getAttribute('width') ||
        (el as HTMLElement).style?.width ||
        '';
      const wNum = parseInt(String(rawW).replace(/[^0-9]/g, ''), 10);
      const wSuffix = Number.isFinite(wNum) && wNum >= 40 ? `{width=${wNum}}` : '';
      return src ? `![${alt}](${src})${wSuffix}` : '';
    }
    case 'sub':
      return `<sub>${inlineChildrenToMd(el)}</sub>`;
    case 'mark':
      return `<mark>${inlineChildrenToMd(el)}</mark>`;
    case 'span':
    case 'sup': {
      const dt = el.getAttribute('data-type');
      if (dt === 'cross-ref') {
        const tType = el.getAttribute('data-target-type') === 'table' ? 'tbl' : 'fig';
        const tId = el.getAttribute('data-target-id') || '1';
        return `[@${tType}:${tId}]`;
      }
      if (dt === 'citation') {
        const key = el.getAttribute('data-cite-key') || 'ref';
        const loc = el.getAttribute('data-locator') || '';
        const mode = el.getAttribute('data-mode') || 'parenthetical';
        if (mode === 'narrative') {
          return loc ? `@${key} [${loc}]` : `@${key}`;
        }
        return loc ? `[@${key}, ${loc}]` : `[@${key}]`;
      }
      if (dt === 'footnote') {
        const note = el.getAttribute('data-note') || el.textContent || '';
        return `[^${note}]`;
      }
      if (dt === 'equation') {
        const latex = el.getAttribute('data-latex') || '';
        return `$${latex}$`;
      }
      if (el.tagName.toLowerCase() === 'sup') {
        return `<sup>${inlineChildrenToMd(el)}</sup>`;
      }
      const fsAttr = el.getAttribute('data-font-size');
      const styleFsMatch = /^([0-9]+(?:\.[0-9]+)?)\s*pt$/i.exec((el.style?.fontSize || '').trim());
      const fsPt = Number(fsAttr || styleFsMatch?.[1]);
      const validPt = Number.isFinite(fsPt) && fsPt >= 6 && fsPt <= 96 ? fsPt : null;
      const fam = sanitizeFontFamilyName(
        el.getAttribute('data-font-family') || el.style?.fontFamily || ''
      );
      if (validPt || fam) {
        const attrParts: string[] = [];
        const styleParts: string[] = [];
        if (fam) {
          attrParts.push(`data-font-family="${fam}"`);
          styleParts.push(`font-family: ${fam}`);
        }
        if (validPt) {
          attrParts.push(`data-font-size="${validPt}"`);
          styleParts.push(`font-size: ${validPt}pt`);
        }
        attrParts.push(`style="${styleParts.join('; ')};"`);
        return `<span ${attrParts.join(' ')}>${inlineChildrenToMd(el)}</span>`;
      }
      return inlineChildrenToMd(el);
    }
    default:
      return inlineChildrenToMd(el);
  }
}

function listToMd(listEl: HTMLElement, ordered: boolean, depth = 0): string {
  const indent = '  '.repeat(depth);
  const isTask =
    !ordered &&
    (listEl.classList.contains('task-list') || !!listEl.querySelector(':scope > li > input[type="checkbox"]'));
  const lines: string[] = [];
  let idx = 1;

  Array.from(listEl.children).forEach((li) => {
    if (li.tagName.toLowerCase() !== 'li') return;
    const nestedLists: HTMLElement[] = [];
    let inlineText = '';

    li.childNodes.forEach((child) => {
      if (child.nodeType === 1) {
        const tag = (child as HTMLElement).tagName.toLowerCase();
        if (tag === 'ul' || tag === 'ol') {
          nestedLists.push(child as HTMLElement);
          return;
        }
        if (isTask && tag === 'input') return;
      }
      inlineText += inlineNodeToMd(child);
    });

    const clean = inlineText.trim();
    if (isTask) {
      const cb = li.querySelector(':scope > input[type="checkbox"]') as HTMLInputElement | null;
      lines.push(`${indent}- [${cb?.checked ? 'x' : ' '}] ${clean}`);
    } else if (ordered) {
      if (clean || nestedLists.length > 0) {
        lines.push(`${indent}${idx}. ${clean}`);
        idx++;
      }
    } else {
      if (clean || nestedLists.length > 0) {
        lines.push(`${indent}- ${clean}`);
      }
    }

    for (const nl of nestedLists) {
      lines.push(listToMd(nl, nl.tagName.toLowerCase() === 'ol', depth + 1));
    }
  });

  return lines.filter(Boolean).join('\n');
}

function blockNodeToMd(node: Node): string {
  if (node.nodeType === 3) {
    return (node.textContent || '').trim();
  }
  if (node.nodeType !== 1) return '';
  const el = node as HTMLElement;
  const tag = el.tagName.toLowerCase();

  if (/^h[1-6]$/.test(tag)) {
    const level = Number(tag[1]);
    const text = inlineChildrenToMd(el).replace(/\s+/g, ' ').trim();
    const pstyle = extractBlockPrecisionFromEl(el);
    return text ? `${formatPstyleComment(pstyle)}${'#'.repeat(level)} ${text}` : '';
  }

  if (tag === 'div') {
    const dt = el.getAttribute('data-type');
    if (dt === 'page-break') return '\\newpage';
    if (dt === 'equation') {
      const latex = el.getAttribute('data-latex') || '';
      return `$$\n${latex}\n$$`;
    }
    if (dt === 'chart-figure') {
      const figId = el.getAttribute('data-figure-id') || '';
      const caption = el.getAttribute('data-caption') || 'Figura';
      const src = el.getAttribute('data-svg') || el.querySelector('img')?.getAttribute('src') || '';
      const prefix = figId ? `<!-- fig-meta:${JSON.stringify({ id: figId })} -->\n` : '';
      return prefix + (src ? `![${caption}](${src})` : `> [Figura: ${caption}]`);
    }
  }

  if (tag === 'p' || tag === 'div') {
    const text = inlineChildrenToMd(el).trim();
    const pstyle = tag === 'p' ? extractBlockPrecisionFromEl(el) : null;
    return text ? `${formatPstyleComment(pstyle)}${text}` : '';
  }

  if (tag === 'hr') {
    return '---';
  }

  if (tag === 'blockquote') {
    const text = inlineChildrenToMd(el).trim();
    if (!text) return '';
    return text
      .split('\n')
      .map((l) => `> ${l.trim()}`)
      .join('\n');
  }

  if (tag === 'pre') {
    const lang = el.getAttribute('data-lang') || '';
    const codeEl = el.querySelector('code');
    const code = (codeEl ? codeEl.textContent : el.textContent) || '';
    return `\`\`\`${lang}\n${code.replace(/\n$/, '')}\n\`\`\``;
  }

  if (tag === 'ul') {
    return listToMd(el, false, 0);
  }

  if (tag === 'ol') {
    return listToMd(el, true, 0);
  }

  if (tag === 'table') {
    const rows: string[][] = [];
    el.querySelectorAll('tr').forEach((tr) => {
      const cells = Array.from(tr.children).map((cell) =>
        inlineChildrenToMd(cell).replace(/\s+/g, ' ').trim().replace(/\|/g, '\\|')
      );
      if (cells.length > 0) rows.push(cells);
    });
    if (rows.length === 0) return '';
    const colCount = Math.max(...rows.map((r) => r.length));
    const norm = rows.map((r) => Array.from({ length: colCount }, (_, i) => r[i] ?? ''));
    const header = `| ${norm[0].join(' | ')} |`;
    const sep = `| ${Array.from({ length: colCount }, () => '---').join(' | ')} |`;
    const body = norm.slice(1).map((r) => `| ${r.join(' | ')} |`);
    const tableId = el.getAttribute('data-table-id') || '';
    const caption = el.getAttribute('data-caption') || el.querySelector('caption')?.textContent?.trim() || '';
    const metaComment =
      tableId || caption
        ? `<!-- tbl-meta:${JSON.stringify({ id: tableId || undefined, caption: caption || undefined })} -->\n`
        : '';
    return metaComment + [header, sep, ...body].join('\n');
  }

  return inlineChildrenToMd(el).trim();
}

export function domToMarkdown(root: HTMLElement): string {
  const blocks: string[] = [];
  root.childNodes.forEach((child) => {
    const md = blockNodeToMd(child);
    if (md && md.trim() !== '') {
      blocks.push(md.trim());
    }
  });
  return blocks.join('\n\n');
}

// Pure string HTML -> Markdown helper (works in Node without DOM for unit testing & headless serialization)
export function htmlStringToMarkdown(html: string): string {
  let out = html || '';

  // Preformatted code blocks
  out = out.replace(/<pre(?:\s+data-lang="([^"]*)")?[^>]*>\s*(?:<code[^>]*>)?([\s\S]*?)(?:<\/code>)?\s*<\/pre>/gi, (_m, lang, code) => {
    const decoded = code
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .replace(/&amp;/g, '&');
    return `\n\n\`\`\`${lang || ''}\n${decoded.trimEnd()}\n\`\`\`\n\n`;
  });

  // Tables
  out = out.replace(/<table([^>]*)>([\s\S]*?)<\/table>/gi, (_m: string, attrs: string, tableInner: string) => {
    const idM = /data-table-id="([^"]*)"/i.exec(attrs);
    const capM = /data-caption="([^"]*)"/i.exec(attrs) || /<caption[^>]*>([\s\S]*?)<\/caption>/i.exec(tableInner);
    const tblId = idM?.[1]?.trim() || '';
    const tblCap = capM?.[1]?.replace(/<[^>]+>/g, '').trim() || '';
    const trMatches = Array.from(tableInner.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/gi));
    const rows: string[][] = trMatches.map((trM) => {
      const cellMatches = Array.from(trM[1].matchAll(/<t[hd][^>]*>([\s\S]*?)<\/t[hd]>/gi));
      return cellMatches.map((c) => stripInlineTagsToMd(c[1]).replace(/\s+/g, ' ').trim());
    });
    if (rows.length === 0) return '';
    const cols = Math.max(...rows.map((r) => r.length));
    const pad = (r: string[]) => Array.from({ length: cols }, (_, i) => r[i] ?? '');
    const header = `| ${pad(rows[0]).join(' | ')} |`;
    const sep = `| ${Array.from({ length: cols }, () => '---').join(' | ')} |`;
    const rest = rows.slice(1).map((r) => `| ${pad(r).join(' | ')} |`);
    const metaComment =
      tblId || tblCap
        ? `<!-- tbl-meta:${JSON.stringify({ id: tblId || undefined, caption: tblCap || undefined })} -->\n`
        : '';
    return `\n\n${metaComment}${[header, sep, ...rest].join('\n')}\n\n`;
  });

  // Task lists
  out = out.replace(/<ul[^>]*class="[^"]*task-list[^"]*"[^>]*>([\s\S]*?)<\/ul>/gi, (_m: string, inner: string) => {
    const lis = Array.from(inner.matchAll(/<li[^>]*>([\s\S]*?)<\/li>/gi));
    const lines = lis.map((li) => {
      const isChecked = /<input[^>]*checked/i.test(li[1]);
      const clean = stripInlineTagsToMd(li[1].replace(/<input[^>]*>/gi, '')).trim();
      return `- [${isChecked ? 'x' : ' '}] ${clean}`;
    });
    return `\n\n${lines.join('\n')}\n\n`;
  });

  // Unordered lists
  out = out.replace(/<ul[^>]*>([\s\S]*?)<\/ul>/gi, (_m: string, inner: string) => {
    const lis = Array.from(inner.matchAll(/<li[^>]*>([\s\S]*?)<\/li>/gi));
    return `\n\n${lis.map((li) => `- ${stripInlineTagsToMd(li[1]).trim()}`).join('\n')}\n\n`;
  });

  // Ordered lists
  out = out.replace(/<ol[^>]*>([\s\S]*?)<\/ol>/gi, (_m: string, inner: string) => {
    const lis = Array.from(inner.matchAll(/<li[^>]*>([\s\S]*?)<\/li>/gi));
    return `\n\n${lis.map((li, i) => `${i + 1}. ${stripInlineTagsToMd(li[1]).trim()}`).join('\n')}\n\n`;
  });

  // Headings
  out = out.replace(/<h([1-6])([^>]*)>([\s\S]*?)<\/h\1>/gi, (_m, lvl, attrs, inner) => {
    const pstyle = extractBlockPrecisionFromAttrsStr(attrs);
    return `\n\n${formatPstyleComment(pstyle)}${'#'.repeat(Number(lvl))} ${stripInlineTagsToMd(inner).trim()}\n\n`;
  });

  // Blockquotes
  out = out.replace(/<blockquote[^>]*>([\s\S]*?)<\/blockquote>/gi, (_m, inner) => {
    const txt = stripInlineTagsToMd(inner.replace(/<\/?p[^>]*>/gi, ' ')).trim();
    return `\n\n> ${txt}\n\n`;
  });

  // Horizontal rule
  out = out.replace(/<hr\s*\/?>/gi, '\n\n---\n\n');

  // Paragraphs
  out = out.replace(/<p([^>]*)>([\s\S]*?)<\/p>/gi, (_m, attrs, inner) => {
    const txt = stripInlineTagsToMd(inner).trim();
    const pstyle = extractBlockPrecisionFromAttrsStr(attrs);
    return txt ? `\n\n${formatPstyleComment(pstyle)}${txt}\n\n` : '\n\n';
  });

  out = stripInlineTagsToMd(out);
  return out
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function stripInlineTagsToMd(s: string): string {
  let out = s;
  const pstyleComments: string[] = [];
  out = out.replace(/<!--\s*(?:pstyle|tbl-meta|fig-meta):\{[\s\S]*?\}\s*-->/gi, (m) => {
    const idx = pstyleComments.length;
    pstyleComments.push(m);
    return `@@PSTYLE_STRIP_${idx}@@`;
  });
  out = out.replace(/<span\b([^>]*data-type="cross-ref"[^>]*)>[\s\S]*?<\/span>/gi, (_m, attrs: string) => {
    const tType = /data-target-type="table"/i.test(attrs) ? 'tbl' : 'fig';
    const tIdM = /data-target-id="([^"]*)"/i.exec(attrs);
    return `[@${tType}:${tIdM?.[1] || '1'}]`;
  });
  const fsTags: string[] = [];
  const innerSpanRx = /<span\b([^>]*)>((?:(?!<span\b)[\s\S])*?)<\/span>/gi;
  let spanPassChanged = true;
  while (spanPassChanged) {
    spanPassChanged = false;
    out = out.replace(innerSpanRx, (_full, attrs: string, inner: string) => {
      spanPassChanged = true;
      const built = buildSafeFontSpanAttrs(attrs || '');
      if (built) {
        const idx = fsTags.length;
        fsTags.push(`<span ${built}>${inner}</span>`);
        return `@@FS_STRIP_${idx}@@`;
      }
      return inner;
    });
  }
  out = out.replace(/<br\s*\/?>/gi, '\n');
  out = out.replace(/<(strong|b)[^>]*>([\s\S]*?)<\/\1>/gi, '**$2**');
  out = out.replace(/<(em|i)[^>]*>([\s\S]*?)<\/\1>/gi, '*$2*');
  out = out.replace(/<u[^>]*>([\s\S]*?)<\/u>/gi, '__$1__');
  out = out.replace(/<(del|s|strike)[^>]*>([\s\S]*?)<\/\1>/gi, '~~$2~~');
  out = out.replace(/<code[^>]*>([\s\S]*?)<\/code>/gi, '`$1`');
  out = out.replace(/<img\b([^>]*)\/?>/gi, (full, attrs: string) => {
    const srcM = /src="([^"]*)"/i.exec(attrs);
    if (!srcM) return full;
    const altM = /alt="([^"]*)"/i.exec(attrs);
    const wM = /(?:data-width|width)="(\d+)"|width:\s*(\d+)px/i.exec(attrs);
    const wNum = wM ? parseInt(wM[1] || wM[2], 10) : NaN;
    const wSuffix = Number.isFinite(wNum) && wNum >= 40 ? `{width=${wNum}}` : '';
    return `![${altM ? altM[1] : ''}](${srcM[1]})${wSuffix}`;
  });
  out = out.replace(/<a[^>]*href="([^"]*)"[^>]*>([\s\S]*?)<\/a>/gi, '[$2]($1)');
  out = out.replace(/<[^>]+>/g, '');
  out = out
    .replace(/&nbsp;/g, ' ')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, '&');
  while (/@@FS_STRIP_(\d+)@@/.test(out)) {
    out = out.replace(/@@FS_STRIP_(\d+)@@/g, (_m, idx) => fsTags[Number(idx)] ?? '');
  }
  out = out.replace(/@@PSTYLE_STRIP_(\d+)@@/g, (_m, idx) => pstyleComments[Number(idx)] ?? '');
  return out;
}

export function buildFullMarkdownDocument(meta: DocumentMeta, bodyMarkdown: string): string {
  const fm = generateFrontMatter(meta);
  return `${fm}\n\n${bodyMarkdown.trim()}\n`;
}

export function parseDocumentStats(plainText: string): {
  words: number;
  chars: number;
  readingMinutes: number;
} {
  const trimmed = plainText.trim();
  const words = trimmed ? trimmed.split(/\s+/).filter(Boolean).length : 0;
  const chars = plainText.replace(/\n/g, '').length;
  const readingMinutes = Math.max(1, Math.ceil(words / 200));
  return { words, chars, readingMinutes: words === 0 ? 0 : readingMinutes };
}
