import type { DocumentMeta } from '../types/editor';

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

function renderInlineMarkdown(text: string): string {
  let out = escapeHtml(text);

  // Protect inline code spans first
  const codeSlots: string[] = [];
  out = out.replace(/`([^`]+)`/g, (_m, code) => {
    const idx = codeSlots.length;
    codeSlots.push(`<code>${code}</code>`);
    return `@@CODE_${idx}@@`;
  });

  // Images ![alt](url)
  out = out.replace(/!\[([^\]]*)\]\(([^)\s]+)\)/g, (_m, alt, url) => {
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

  return out;
}

function isTableSeparator(line: string): boolean {
  return /^\s*\|?(\s*:?-+:?\s*\|)+\s*:?-+:?\s*\|?\s*$/.test(line);
}

function splitTableRow(line: string): string[] {
  const trimmed = line.trim().replace(/^\|/, '').replace(/\|$/, '');
  return trimmed.split('|').map((c) => c.trim());
}

export function markdownToHtml(md: string): string {
  const lines = (md || '').replace(/\r\n/g, '\n').split('\n');
  const blocks: string[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];

    // Blank line
    if (!line.trim()) {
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
      blocks.push(`<h${lvl}>${renderInlineMarkdown(hMatch[2].trim())}</h${lvl}>`);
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
      blocks.push(`<table>${thead}${tbody}</table>`);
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
      !/^\s*>\s?/.test(lines[i]) &&
      !/^\s*[-*+]\s+/.test(lines[i]) &&
      !/^\s*\d+\.\s+/.test(lines[i])
    ) {
      paraLines.push(lines[i].trim());
      i++;
    }
    if (paraLines.length > 0) {
      blocks.push(`<p>${renderInlineMarkdown(paraLines.join(' '))}</p>`);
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
      return src ? `![${alt}](${src})` : '';
    }
    case 'sub':
      return `<sub>${inlineChildrenToMd(el)}</sub>`;
    case 'mark':
      return `<mark>${inlineChildrenToMd(el)}</mark>`;
    case 'span':
    case 'sup': {
      const dt = el.getAttribute('data-type');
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
    return text ? `${'#'.repeat(level)} ${text}` : '';
  }

  if (tag === 'div') {
    const dt = el.getAttribute('data-type');
    if (dt === 'page-break') return '\\newpage';
    if (dt === 'equation') {
      const latex = el.getAttribute('data-latex') || '';
      return `$$\n${latex}\n$$`;
    }
    if (dt === 'chart-figure') {
      const caption = el.getAttribute('data-caption') || 'Figura';
      const src = el.getAttribute('data-svg') || el.querySelector('img')?.getAttribute('src') || '';
      return src ? `![${caption}](${src})` : `> [Figura: ${caption}]`;
    }
  }

  if (tag === 'p' || tag === 'div') {
    const text = inlineChildrenToMd(el).trim();
    return text;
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
    return [header, sep, ...body].join('\n');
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
  out = out.replace(/<table[^>]*>([\s\S]*?)<\/table>/gi, (_m: string, tableInner: string) => {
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
    return `\n\n${[header, sep, ...rest].join('\n')}\n\n`;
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
  out = out.replace(/<h([1-6])[^>]*>([\s\S]*?)<\/h\1>/gi, (_m, lvl, inner) => {
    return `\n\n${'#'.repeat(Number(lvl))} ${stripInlineTagsToMd(inner).trim()}\n\n`;
  });

  // Blockquotes
  out = out.replace(/<blockquote[^>]*>([\s\S]*?)<\/blockquote>/gi, (_m, inner) => {
    const txt = stripInlineTagsToMd(inner.replace(/<\/?p[^>]*>/gi, ' ')).trim();
    return `\n\n> ${txt}\n\n`;
  });

  // Horizontal rule
  out = out.replace(/<hr\s*\/?>/gi, '\n\n---\n\n');

  // Paragraphs
  out = out.replace(/<p[^>]*>([\s\S]*?)<\/p>/gi, (_m, inner) => {
    const txt = stripInlineTagsToMd(inner).trim();
    return txt ? `\n\n${txt}\n\n` : '\n\n';
  });

  out = stripInlineTagsToMd(out);
  return out
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function stripInlineTagsToMd(s: string): string {
  let out = s;
  out = out.replace(/<br\s*\/?>/gi, '\n');
  out = out.replace(/<(strong|b)[^>]*>([\s\S]*?)<\/\1>/gi, '**$2**');
  out = out.replace(/<(em|i)[^>]*>([\s\S]*?)<\/\1>/gi, '*$2*');
  out = out.replace(/<u[^>]*>([\s\S]*?)<\/u>/gi, '__$1__');
  out = out.replace(/<(del|s|strike)[^>]*>([\s\S]*?)<\/\1>/gi, '~~$2~~');
  out = out.replace(/<code[^>]*>([\s\S]*?)<\/code>/gi, '`$1`');
  out = out.replace(/<img[^>]*src="([^"]*)"[^>]*alt="([^"]*)"[^>]*\/?>/gi, '![$2]($1)');
  out = out.replace(/<img[^>]*alt="([^"]*)"[^>]*src="([^"]*)"[^>]*\/?>/gi, '![$1]($2)');
  out = out.replace(/<a[^>]*href="([^"]*)"[^>]*>([\s\S]*?)<\/a>/gi, '[$2]($1)');
  out = out.replace(/<[^>]+>/g, '');
  out = out
    .replace(/&nbsp;/g, ' ')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, '&');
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
