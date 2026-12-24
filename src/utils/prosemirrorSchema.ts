import { DOMParser as PmDOMParser, DOMSerializer, Schema, type Node as PmNode } from '@tiptap/pm/model';
import { addListNodes } from '@tiptap/pm/schema-list';
import { tableNodes } from '@tiptap/pm/tables';
import { resolveAcademicFontCss } from '../data/academicCatalog';
import {
  getSemanticRoleLabel,
  parseSemanticBlockRole,
} from './rigorousEvaluation';

const rawTableNodes = tableNodes({
  tableGroup: 'block',
  cellContent: 'block+',
  cellAttributes: {},
});

const baseTableNodes = {
  ...rawTableNodes,
  table: {
    ...rawTableNodes.table,
    attrs: {
      tableId: { default: '' },
      caption: { default: '' },
    },
    parseDOM: [
      {
        tag: 'table',
        getAttrs(dom: HTMLElement | string) {
          if (typeof dom === 'string') return {};
          const captionText =
            dom.getAttribute('data-caption') ||
            dom.querySelector('caption')?.textContent?.trim() ||
            '';
          return {
            tableId: dom.getAttribute('data-table-id') || '',
            caption: captionText,
          };
        },
      },
    ],
    toDOM(node: PmNode) {
      const attrs: Record<string, string> = {};
      if (node.attrs.tableId) attrs['data-table-id'] = String(node.attrs.tableId);
      if (node.attrs.caption) attrs['data-caption'] = String(node.attrs.caption);
      return ['table', attrs, ['tbody', 0]] as const;
    },
  },
};

function parseNumAttr(
  dom: HTMLElement,
  dataAttr: string,
  cssVal: string,
  unitSuffix: string
): number | null {
  const rawData = dom.getAttribute(dataAttr);
  if (rawData !== null && rawData !== '') {
    const n = Number(rawData);
    if (Number.isFinite(n)) return n;
  }
  if (cssVal) {
    const rx = unitSuffix
      ? new RegExp(`^(-?[0-9]+(?:\\.[0-9]+)?)\\s*${unitSuffix}$`, 'i')
      : /^(-?[0-9]+(?:\.[0-9]+)?)$/;
    const m = rx.exec(cssVal.trim());
    if (m) {
      const n = Number(m[1]);
      if (Number.isFinite(n)) return n;
    }
  }
  return null;
}

function parseBlockStyleAttrs(dom: HTMLElement | string) {
  if (typeof dom === 'string') return {};
  const align = dom.style.textAlign || null;
  return {
    textAlign:
      align === 'left' || align === 'center' || align === 'right' || align === 'justify'
        ? align
        : null,
    lineHeight: parseNumAttr(dom, 'data-line-height', dom.style.lineHeight || '', ''),
    spaceBeforePt: parseNumAttr(dom, 'data-space-before', dom.style.marginTop || '', 'pt'),
    spaceAfterPt: parseNumAttr(dom, 'data-space-after', dom.style.marginBottom || '', 'pt'),
    firstLineIndentCm: parseNumAttr(dom, 'data-first-indent', dom.style.textIndent || '', 'cm'),
    leftIndentCm: parseNumAttr(dom, 'data-left-indent', dom.style.paddingLeft || '', 'cm'),
    rightIndentCm: parseNumAttr(dom, 'data-right-indent', dom.style.paddingRight || '', 'cm'),
    letterSpacingEm: parseNumAttr(dom, 'data-letter-spacing', dom.style.letterSpacing || '', 'em'),
    semanticRole: parseSemanticBlockRole(dom.getAttribute('data-semantic-role')),
  };
}

function buildBlockDomAttrs(attrs: Record<string, any>): Record<string, string> {
  const styles: string[] = [];
  const out: Record<string, string> = {};
  if (attrs.textAlign) styles.push(`text-align: ${attrs.textAlign}`);
  if (typeof attrs.lineHeight === 'number' && Number.isFinite(attrs.lineHeight)) {
    styles.push(`line-height: ${attrs.lineHeight}`);
    out['data-line-height'] = String(attrs.lineHeight);
  }
  if (typeof attrs.spaceBeforePt === 'number' && Number.isFinite(attrs.spaceBeforePt)) {
    styles.push(`margin-top: ${attrs.spaceBeforePt}pt`);
    out['data-space-before'] = String(attrs.spaceBeforePt);
  }
  if (typeof attrs.spaceAfterPt === 'number' && Number.isFinite(attrs.spaceAfterPt)) {
    styles.push(`margin-bottom: ${attrs.spaceAfterPt}pt`);
    out['data-space-after'] = String(attrs.spaceAfterPt);
  }
  if (typeof attrs.firstLineIndentCm === 'number' && Number.isFinite(attrs.firstLineIndentCm)) {
    styles.push(`text-indent: ${attrs.firstLineIndentCm}cm`);
    out['data-first-indent'] = String(attrs.firstLineIndentCm);
  }
  if (typeof attrs.leftIndentCm === 'number' && Number.isFinite(attrs.leftIndentCm)) {
    styles.push(`padding-left: ${attrs.leftIndentCm}cm`);
    out['data-left-indent'] = String(attrs.leftIndentCm);
  }
  if (typeof attrs.rightIndentCm === 'number' && Number.isFinite(attrs.rightIndentCm)) {
    styles.push(`padding-right: ${attrs.rightIndentCm}cm`);
    out['data-right-indent'] = String(attrs.rightIndentCm);
  }
  if (typeof attrs.letterSpacingEm === 'number' && Number.isFinite(attrs.letterSpacingEm)) {
    styles.push(`letter-spacing: ${attrs.letterSpacingEm}em`);
    out['data-letter-spacing'] = String(attrs.letterSpacingEm);
  }
  if (styles.length > 0) {
    out.style = `${styles.join('; ')};`;
  }
  if (typeof attrs.semanticRole === 'string' && attrs.semanticRole.trim()) {
    const parsedRole = parseSemanticBlockRole(attrs.semanticRole);
    if (parsedRole) {
      out['data-semantic-role'] = parsedRole;
      out['data-semantic-label'] = getSemanticRoleLabel(parsedRole, 'pt');
    } else {
      out['data-semantic-role'] = attrs.semanticRole.trim();
    }
  }
  return out;
}

const blockPrecisionAttrDefaults = {
  textAlign: { default: null },
  lineHeight: { default: null },
  spaceBeforePt: { default: null },
  spaceAfterPt: { default: null },
  firstLineIndentCm: { default: null },
  leftIndentCm: { default: null },
  rightIndentCm: { default: null },
  letterSpacingEm: { default: null },
  semanticRole: { default: null },
};

const rawNodes = {
  doc: {
    content: 'block+',
  },
  paragraph: {
    content: 'inline*',
    group: 'block',
    attrs: { ...blockPrecisionAttrDefaults },
    parseDOM: [
      {
        tag: 'p',
        getAttrs: (dom: HTMLElement | string) => parseBlockStyleAttrs(dom),
      },
    ],
    toDOM(node: PmNode) {
      const domAttrs = buildBlockDomAttrs(node.attrs);
      return Object.keys(domAttrs).length > 0
        ? (['p', domAttrs, 0] as const)
        : (['p', 0] as const);
    },
  },
  blockquote: {
    content: 'block+',
    group: 'block',
    defining: true,
    attrs: {
      longQuote: { default: false },
      semanticRole: { default: null },
    },
    parseDOM: [
      {
        tag: 'blockquote',
        getAttrs(dom: HTMLElement | string) {
          if (typeof dom === 'string') return {};
          return {
            longQuote: dom.classList.contains('long-quote'),
            semanticRole: parseSemanticBlockRole(dom.getAttribute('data-semantic-role')),
          };
        },
      },
    ],
    toDOM(node: PmNode) {
      const attrs: Record<string, string> = {};
      if (node.attrs.longQuote) attrs.class = 'long-quote';
      const parsedRole = parseSemanticBlockRole(node.attrs.semanticRole);
      if (parsedRole) {
        attrs['data-semantic-role'] = parsedRole;
        attrs['data-semantic-label'] = getSemanticRoleLabel(parsedRole, 'pt');
      }
      return ['blockquote', attrs, 0] as const;
    },
  },
  horizontal_rule: {
    group: 'block',
    parseDOM: [{ tag: 'hr' }],
    toDOM() {
      return ['hr'] as const;
    },
  },
  page_break: {
    group: 'block',
    atom: true,
    selectable: true,
    parseDOM: [{ tag: 'div[data-type="page-break"]' }],
    toDOM() {
      return [
        'div',
        {
          'data-type': 'page-break',
          class: 'page-break-marker',
          contenteditable: 'false',
        },
        ['span', {}, 'Quebra de página'],
      ] as const;
    },
  },
  heading: {
    attrs: {
      level: { default: 1 },
      ...blockPrecisionAttrDefaults,
    },
    content: 'inline*',
    group: 'block',
    defining: true,
    parseDOM: [1, 2, 3, 4, 5, 6].map((level) => ({
      tag: `h${level}`,
      getAttrs: (dom: HTMLElement | string) => ({
        level,
        ...parseBlockStyleAttrs(dom),
      }),
    })),
    toDOM(node: PmNode) {
      const domAttrs = buildBlockDomAttrs(node.attrs);
      return Object.keys(domAttrs).length > 0
        ? ([`h${node.attrs.level}`, domAttrs, 0] as const)
        : ([`h${node.attrs.level}`, 0] as const);
    },
  },
  code_block: {
    content: 'text*',
    marks: '',
    group: 'block',
    code: true,
    defining: true,
    attrs: {
      lang: { default: '' },
    },
    parseDOM: [
      {
        tag: 'pre',
        preserveWhitespace: 'full' as const,
        getAttrs(dom: HTMLElement | string) {
          if (typeof dom === 'string') return {};
          return { lang: dom.getAttribute('data-lang') || '' };
        },
      },
    ],
    toDOM(node: PmNode) {
      return [
        'pre',
        node.attrs.lang ? { 'data-lang': node.attrs.lang } : {},
        ['code', 0],
      ] as const;
    },
  },
  text: {
    group: 'inline',
  },
  hard_break: {
    inline: true,
    group: 'inline',
    selectable: false,
    parseDOM: [{ tag: 'br' }],
    toDOM() {
      return ['br'] as const;
    },
  },
  image: {
    inline: true,
    attrs: {
      src: {},
      alt: { default: '' },
      title: { default: '' },
      width: { default: null },
    },
    group: 'inline',
    draggable: true,
    parseDOM: [
      {
        tag: 'img[src]',
        getAttrs(dom: HTMLElement | string) {
          if (typeof dom === 'string') return {};
          const rawW =
            dom.getAttribute('data-width') ||
            dom.getAttribute('width') ||
            dom.style.width ||
            '';
          const parsedW = parseInt(String(rawW).replace(/[^0-9]/g, ''), 10);
          return {
            src: dom.getAttribute('src') || '',
            alt: dom.getAttribute('alt') || '',
            title: dom.getAttribute('title') || '',
            width: Number.isFinite(parsedW) && parsedW >= 40 ? parsedW : null,
          };
        },
      },
    ],
    toDOM(node: PmNode) {
      const w =
        typeof node.attrs.width === 'number' && Number.isFinite(node.attrs.width)
          ? Math.round(node.attrs.width)
          : null;
      const attrs: Record<string, string> = {
        src: node.attrs.src,
        alt: node.attrs.alt || '',
        title: node.attrs.title || '',
      };
      if (w && w >= 40) {
        attrs['data-width'] = String(w);
        attrs.style = `width: ${w}px; height: auto;`;
      }
      return ['img', attrs] as const;
    },
  },
  citation: {
    inline: true,
    group: 'inline',
    atom: true,
    selectable: true,
    attrs: {
      citeKey: { default: '' },
      mode: { default: 'parenthetical' },
      locator: { default: '' },
      displayText: { default: '' },
    },
    parseDOM: [
      {
        tag: 'span[data-type="citation"]',
        getAttrs(dom: HTMLElement | string) {
          if (typeof dom === 'string') return {};
          return {
            citeKey: dom.getAttribute('data-cite-key') || '',
            mode: dom.getAttribute('data-mode') || 'parenthetical',
            locator: dom.getAttribute('data-locator') || '',
            displayText: dom.textContent || '',
          };
        },
      },
    ],
    leafText(node: PmNode) {
      return (
        node.attrs.displayText ||
        (node.attrs.locator
          ? `(@${node.attrs.citeKey}, ${node.attrs.locator})`
          : `(@${node.attrs.citeKey})`)
      );
    },
    toDOM(node: PmNode) {
      const label =
        node.attrs.displayText ||
        (node.attrs.locator
          ? `(@${node.attrs.citeKey}, ${node.attrs.locator})`
          : `(@${node.attrs.citeKey})`);
      return [
        'span',
        {
          'data-type': 'citation',
          'data-cite-key': node.attrs.citeKey,
          'data-mode': node.attrs.mode,
          'data-locator': node.attrs.locator || '',
          class: 'pm-citation-chip',
          contenteditable: 'false',
        },
        label,
      ] as const;
    },
  },
  footnote: {
    inline: true,
    group: 'inline',
    atom: true,
    selectable: true,
    attrs: {
      note: { default: '' },
      index: { default: 1 },
    },
    parseDOM: [
      {
        tag: 'sup[data-type="footnote"]',
        priority: 60,
        getAttrs(dom: HTMLElement | string) {
          if (typeof dom === 'string') return {};
          return {
            note: dom.getAttribute('data-note') || '',
            index: Number(dom.getAttribute('data-index') || '1') || 1,
          };
        },
      },
    ],
    toDOM(node: PmNode) {
      return [
        'sup',
        {
          'data-type': 'footnote',
          'data-note': node.attrs.note,
          'data-index': String(node.attrs.index || 1),
          title: node.attrs.note,
          class: 'pm-footnote-chip',
          contenteditable: 'false',
        },
        `[${node.attrs.index || '*'}]`,
      ] as const;
    },
  },
  equation_inline: {
    inline: true,
    group: 'inline',
    atom: true,
    selectable: true,
    attrs: {
      latex: { default: 'x^2' },
      svgDataUrl: { default: '' },
      fractionSize: { default: '' },
      annotationsJson: { default: '' },
    },
    parseDOM: [
      {
        tag: 'span[data-type="equation"]',
        getAttrs(dom: HTMLElement | string) {
          if (typeof dom === 'string') return {};
          const img = dom.querySelector('img');
          const fs = dom.getAttribute('data-fraction-size') || '';
          return {
            latex: dom.getAttribute('data-latex') || '',
            svgDataUrl: dom.getAttribute('data-svg') || img?.getAttribute('src') || '',
            fractionSize: fs === 'normal' || fs === 'reduced' ? fs : '',
            annotationsJson: dom.getAttribute('data-annotations') || '',
          };
        },
      },
    ],
    toDOM(node: PmNode) {
      const children: unknown[] = node.attrs.svgDataUrl
        ? [['img', { src: node.attrs.svgDataUrl, alt: node.attrs.latex, class: 'pm-eq-img' }]]
        : [`$${node.attrs.latex}$`];
      return [
        'span',
        {
          'data-type': 'equation',
          'data-display': 'false',
          'data-latex': node.attrs.latex,
          'data-svg': node.attrs.svgDataUrl || '',
          ...(node.attrs.fractionSize ? { 'data-fraction-size': node.attrs.fractionSize } : {}),
          ...(node.attrs.annotationsJson
            ? { 'data-annotations': node.attrs.annotationsJson }
            : {}),
          class: node.attrs.annotationsJson
            ? 'pm-equation-inline pm-equation-annotated'
            : 'pm-equation-inline',
          contenteditable: 'false',
          title: 'Duplo clique para editar equação',
        },
        ...children,
      ] as any;
    },
  },
  equation_block: {
    group: 'block',
    atom: true,
    selectable: true,
    attrs: {
      latex: { default: 'E = mc^2' },
      label: { default: '(1)' },
      svgDataUrl: { default: '' },
      fractionSize: { default: '' },
      annotationsJson: { default: '' },
    },
    parseDOM: [
      {
        tag: 'div[data-type="equation"]',
        getAttrs(dom: HTMLElement | string) {
          if (typeof dom === 'string') return {};
          const img = dom.querySelector('img');
          const fs = dom.getAttribute('data-fraction-size') || '';
          return {
            latex: dom.getAttribute('data-latex') || '',
            label: dom.getAttribute('data-label') || '',
            svgDataUrl: dom.getAttribute('data-svg') || img?.getAttribute('src') || '',
            fractionSize: fs === 'normal' || fs === 'reduced' ? fs : '',
            annotationsJson: dom.getAttribute('data-annotations') || '',
          };
        },
      },
    ],
    toDOM(node: PmNode) {
      const content = node.attrs.svgDataUrl
        ? ['img', { src: node.attrs.svgDataUrl, alt: node.attrs.latex, class: 'pm-eq-block-img' }]
        : ['code', { class: 'pm-eq-fallback' }, `$$ ${node.attrs.latex} $$`];
      return [
        'div',
        {
          'data-type': 'equation',
          'data-display': 'true',
          'data-latex': node.attrs.latex,
          'data-label': node.attrs.label || '',
          'data-svg': node.attrs.svgDataUrl || '',
          ...(node.attrs.fractionSize ? { 'data-fraction-size': node.attrs.fractionSize } : {}),
          ...(node.attrs.annotationsJson
            ? { 'data-annotations': node.attrs.annotationsJson }
            : {}),
          class: node.attrs.annotationsJson
            ? 'pm-equation-block pm-equation-annotated'
            : 'pm-equation-block',
          contenteditable: 'false',
          title: 'Duplo clique para editar equação',
        },
        ['div', { class: 'pm-eq-body' }, content],
        ...(node.attrs.label && !node.attrs.annotationsJson
          ? [['span', { class: 'pm-eq-label' }, node.attrs.label]]
          : []),
      ] as any;
    },
  },
  cross_ref: {
    inline: true,
    group: 'inline',
    atom: true,
    selectable: true,
    attrs: {
      targetType: { default: 'figure' },
      targetId: { default: '' },
      displayText: { default: 'Figura 1' },
    },
    parseDOM: [
      {
        tag: 'span[data-type="cross-ref"]',
        getAttrs(dom: HTMLElement | string) {
          if (typeof dom === 'string') return {};
          const tType = dom.getAttribute('data-target-type') === 'table' ? 'table' : 'figure';
          const tId = dom.getAttribute('data-target-id') || '';
          const txt = dom.textContent?.trim() || (tType === 'table' ? 'Tabela' : 'Figura');
          return {
            targetType: tType,
            targetId: tId,
            displayText: txt,
          };
        },
      },
    ],
    toDOM(node: PmNode) {
      const tType = node.attrs.targetType === 'table' ? 'table' : 'figure';
      const label = node.attrs.displayText || (tType === 'table' ? 'Tabela' : 'Figura');
      return [
        'span',
        {
          'data-type': 'cross-ref',
          'data-target-type': tType,
          'data-target-id': node.attrs.targetId || '',
          class: 'pm-crossref-chip',
          contenteditable: 'false',
          title: `Referência cruzada (${tType === 'table' ? 'Tabela' : 'Figura'}: ${node.attrs.targetId || 'sem ID'})`,
        },
        label,
      ] as const;
    },
  },
  chart_figure: {
    group: 'block',
    atom: true,
    selectable: true,
    attrs: {
      figureId: { default: '' },
      specJson: { default: '' },
      caption: { default: 'Gráfico / Figura' },
      sourceNote: { default: 'Elaboração própria' },
      svgDataUrl: { default: '' },
    },
    parseDOM: [
      {
        tag: 'div[data-type="chart-figure"]',
        getAttrs(dom: HTMLElement | string) {
          if (typeof dom === 'string') return {};
          const img = dom.querySelector('img');
          const specJson = dom.getAttribute('data-spec') || '';
          let figureId = dom.getAttribute('data-figure-id') || '';
          if (!figureId && specJson) {
            try {
              const parsed = JSON.parse(specJson) as { figureId?: string };
              if (parsed.figureId) figureId = parsed.figureId;
            } catch {
              // ignore
            }
          }
          const rawCaption = (dom.getAttribute('data-caption') || 'Gráfico / Figura')
            .replace(/^figura\s+\d+\s*[—–:-]\s*/i, '')
            .trim();
          return {
            figureId,
            specJson,
            caption: rawCaption || 'Gráfico / Figura',
            sourceNote: dom.getAttribute('data-source') || '',
            svgDataUrl: dom.getAttribute('data-svg') || img?.getAttribute('src') || '',
          };
        },
      },
    ],
    toDOM(node: PmNode) {
      let figureId = node.attrs.figureId || '';
      if (!figureId && node.attrs.specJson) {
        try {
          const parsed = JSON.parse(node.attrs.specJson) as { figureId?: string };
          if (parsed.figureId) figureId = parsed.figureId;
        } catch {
          // ignore
        }
      }
      const cleanCaption = String(node.attrs.caption || 'Gráfico / Figura')
        .replace(/^figura\s+\d+\s*[—–:-]\s*/i, '')
        .trim() || 'Gráfico / Figura';
      return [
        'div',
        {
          'data-type': 'chart-figure',
          ...(figureId ? { 'data-figure-id': figureId } : {}),
          'data-spec': node.attrs.specJson || '',
          'data-caption': cleanCaption,
          'data-source': node.attrs.sourceNote || '',
          'data-svg': node.attrs.svgDataUrl || '',
          class: 'pm-chart-figure',
          contenteditable: 'false',
          title: 'Duplo clique para editar gráfico / eixo numérico',
        },
        [
          'div',
          { class: 'pm-chart-caption' },
          cleanCaption,
        ],
        node.attrs.svgDataUrl
          ? ['img', { src: node.attrs.svgDataUrl, alt: cleanCaption, class: 'pm-chart-img' }]
          : ['div', { class: 'pm-chart-empty' }, '[Gráfico / Diagrama]'],
        ...(node.attrs.sourceNote
          ? [['div', { class: 'pm-chart-source' }, `Fonte: ${node.attrs.sourceNote}`]]
          : []),
      ] as any;
    },
  },
  task_list: {
    group: 'block',
    content: 'task_item+',
    parseDOM: [{ tag: 'ul.task-list', priority: 60 }],
    toDOM() {
      return ['ul', { class: 'task-list' }, 0] as const;
    },
  },
  task_item: {
    content: 'paragraph block*',
    defining: true,
    attrs: { checked: { default: false } },
    parseDOM: [
      {
        tag: 'ul.task-list > li',
        priority: 60,
        getAttrs(dom: HTMLElement | string) {
          if (typeof dom === 'string') return {};
          const cb = dom.querySelector('input[type="checkbox"]') as HTMLInputElement | null;
          return { checked: !!cb?.checked };
        },
      },
    ],
    toDOM(node: PmNode) {
      return [
        'li',
        { 'data-checked': node.attrs.checked ? 'true' : 'false' },
        [
          'input',
          {
            type: 'checkbox',
            ...(node.attrs.checked ? { checked: 'checked' } : {}),
          },
        ],
        ['div', { class: 'task-content' }, 0],
      ] as const;
    },
  },
};

const marks = {
  strong: {
    parseDOM: [{ tag: 'strong' }, { tag: 'b' }],
    toDOM() {
      return ['strong', 0] as const;
    },
  },
  em: {
    parseDOM: [{ tag: 'em' }, { tag: 'i' }],
    toDOM() {
      return ['em', 0] as const;
    },
  },
  underline: {
    parseDOM: [{ tag: 'u' }],
    toDOM() {
      return ['u', 0] as const;
    },
  },
  strike: {
    parseDOM: [{ tag: 'del' }, { tag: 's' }, { tag: 'strike' }],
    toDOM() {
      return ['del', 0] as const;
    },
  },
  code: {
    parseDOM: [{ tag: 'code' }],
    toDOM() {
      return ['code', 0] as const;
    },
  },
  superscript: {
    excludes: 'subscript',
    parseDOM: [{ tag: 'sup:not([data-type="footnote"])', priority: 40 }],
    toDOM() {
      return ['sup', 0] as const;
    },
  },
  subscript: {
    excludes: 'superscript',
    parseDOM: [{ tag: 'sub' }],
    toDOM() {
      return ['sub', 0] as const;
    },
  },
  highlight: {
    parseDOM: [{ tag: 'mark' }],
    toDOM() {
      return ['mark', 0] as const;
    },
  },
  fontSize: {
    attrs: {
      pt: { default: null },
    },
    parseDOM: [
      {
        tag: 'span[data-font-size]',
        getAttrs(dom: HTMLElement | string) {
          if (typeof dom === 'string') return false;
          const raw = dom.getAttribute('data-font-size');
          const pt = raw ? Number(raw) : NaN;
          if (!Number.isFinite(pt) || pt <= 0) return false;
          return { pt };
        },
      },
      {
        tag: 'span[style*="font-size"]',
        getAttrs(dom: HTMLElement | string) {
          if (typeof dom === 'string') return false;
          if (dom.getAttribute('data-type')) return false;
          const fs = dom.style.fontSize || '';
          const ptMatch = /^([0-9]+(?:\.[0-9]+)?)\s*pt$/i.exec(fs.trim());
          if (ptMatch) {
            return { pt: Number(ptMatch[1]) };
          }
          const pxMatch = /^([0-9]+(?:\.[0-9]+)?)\s*px$/i.exec(fs.trim());
          if (pxMatch) {
            return { pt: Math.round(Number(pxMatch[1]) * 0.75 * 2) / 2 };
          }
          return false;
        },
      },
    ],
    toDOM(node: PmNode) {
      const pt = node.attrs.pt;
      if (!pt) return ['span', 0] as const;
      return [
        'span',
        {
          'data-font-size': String(pt),
          style: `font-size: ${pt}pt;`,
        },
        0,
      ] as const;
    },
  },
  fontFamily: {
    attrs: {
      family: { default: null },
    },
    parseDOM: [
      {
        tag: 'span[data-font-family]',
        getAttrs(dom: HTMLElement | string) {
          if (typeof dom === 'string') return false;
          const fam = (dom.getAttribute('data-font-family') || '').trim();
          return fam ? { family: fam } : false;
        },
      },
      {
        tag: 'span[style*="font-family"]',
        getAttrs(dom: HTMLElement | string) {
          if (typeof dom === 'string') return false;
          if (dom.getAttribute('data-type')) return false;
          const raw = (dom.style.fontFamily || '').split(',')[0]?.trim().replace(/^["']|["']$/g, '');
          return raw ? { family: raw } : false;
        },
      },
    ],
    toDOM(node: PmNode) {
      const fam = typeof node.attrs.family === 'string' ? node.attrs.family.trim() : '';
      if (!fam) return ['span', 0] as const;
      return [
        'span',
        {
          'data-font-family': fam,
          style: `font-family: ${resolveAcademicFontCss(fam)};`,
        },
        0,
      ] as const;
    },
  },
  link: {
    attrs: {
      href: {},
      title: { default: null },
    },
    inclusive: false,
    parseDOM: [
      {
        tag: 'a[href]',
        getAttrs(dom: HTMLElement | string) {
          if (typeof dom === 'string') return {};
          return {
            href: dom.getAttribute('href') || '',
            title: dom.getAttribute('title'),
          };
        },
      },
    ],
    toDOM(node: PmNode) {
      return [
        'a',
        {
          href: node.attrs.href,
          title: node.attrs.title,
          target: '_blank',
          rel: 'noopener noreferrer',
        },
        0,
      ] as const;
    },
  },
};

const baseSchema = new Schema({ nodes: rawNodes as any, marks: marks as any });
let nodesWithLists = addListNodes(baseSchema.spec.nodes, 'paragraph block*', 'block').append(
  baseTableNodes as any
);
const baseListItem = nodesWithLists.get('list_item');
if (baseListItem) {
  nodesWithLists = nodesWithLists.update('list_item', {
    ...baseListItem,
    attrs: {
      ...(baseListItem.attrs || {}),
      semanticRole: { default: null },
    },
    parseDOM: [
      {
        tag: 'li',
        getAttrs(dom: HTMLElement | string) {
          if (typeof dom === 'string') return {};
          return {
            semanticRole: parseSemanticBlockRole(dom.getAttribute('data-semantic-role')),
          };
        },
      },
    ],
    toDOM(node: PmNode) {
      const parsedRole = parseSemanticBlockRole(node.attrs?.semanticRole);
      if (parsedRole) {
        return [
          'li',
          {
            'data-semantic-role': parsedRole,
            'data-semantic-label': getSemanticRoleLabel(parsedRole, 'pt'),
          },
          0,
        ] as const;
      }
      return ['li', 0] as const;
    },
  });
}

export const scriptoriumSchema = new Schema({
  nodes: nodesWithLists,
  marks: baseSchema.spec.marks,
});

export function parseHtmlToPmDoc(html: string): PmNode {
  const container = document.createElement('div');
  container.innerHTML = html && html.trim() ? html : '<p><br></p>';
  return PmDOMParser.fromSchema(scriptoriumSchema).parse(container);
}

export function serializePmDocToHtml(doc: PmNode): string {
  const div = document.createElement('div');
  const fragment = DOMSerializer.fromSchema(scriptoriumSchema).serializeFragment(doc.content);
  div.appendChild(fragment);
  return div.innerHTML;
}
