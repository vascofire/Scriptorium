import { DOMParser as PmDOMParser, DOMSerializer, Schema, type Node as PmNode } from '@tiptap/pm/model';
import { addListNodes } from '@tiptap/pm/schema-list';
import { tableNodes } from '@tiptap/pm/tables';

const baseTableNodes = tableNodes({
  tableGroup: 'block',
  cellContent: 'block+',
  cellAttributes: {},
});

const rawNodes = {
  doc: {
    content: 'block+',
  },
  paragraph: {
    content: 'inline*',
    group: 'block',
    attrs: {
      textAlign: { default: null },
    },
    parseDOM: [
      {
        tag: 'p',
        getAttrs(dom: HTMLElement | string) {
          if (typeof dom === 'string') return {};
          return { textAlign: dom.style.textAlign || null };
        },
      },
    ],
    toDOM(node: PmNode) {
      return node.attrs.textAlign
        ? (['p', { style: `text-align: ${node.attrs.textAlign};` }, 0] as const)
        : (['p', 0] as const);
    },
  },
  blockquote: {
    content: 'block+',
    group: 'block',
    defining: true,
    attrs: {
      longQuote: { default: false },
    },
    parseDOM: [
      {
        tag: 'blockquote',
        getAttrs(dom: HTMLElement | string) {
          if (typeof dom === 'string') return {};
          return { longQuote: dom.classList.contains('long-quote') };
        },
      },
    ],
    toDOM(node: PmNode) {
      return ['blockquote', node.attrs.longQuote ? { class: 'long-quote' } : {}, 0] as const;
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
      textAlign: { default: null },
    },
    content: 'inline*',
    group: 'block',
    defining: true,
    parseDOM: [
      {
        tag: 'h1',
        getAttrs: (dom: HTMLElement | string) => ({
          level: 1,
          textAlign: typeof dom !== 'string' ? dom.style.textAlign || null : null,
        }),
      },
      {
        tag: 'h2',
        getAttrs: (dom: HTMLElement | string) => ({
          level: 2,
          textAlign: typeof dom !== 'string' ? dom.style.textAlign || null : null,
        }),
      },
      {
        tag: 'h3',
        getAttrs: (dom: HTMLElement | string) => ({
          level: 3,
          textAlign: typeof dom !== 'string' ? dom.style.textAlign || null : null,
        }),
      },
      {
        tag: 'h4',
        getAttrs: (dom: HTMLElement | string) => ({
          level: 4,
          textAlign: typeof dom !== 'string' ? dom.style.textAlign || null : null,
        }),
      },
      {
        tag: 'h5',
        getAttrs: (dom: HTMLElement | string) => ({
          level: 5,
          textAlign: typeof dom !== 'string' ? dom.style.textAlign || null : null,
        }),
      },
      {
        tag: 'h6',
        getAttrs: (dom: HTMLElement | string) => ({
          level: 6,
          textAlign: typeof dom !== 'string' ? dom.style.textAlign || null : null,
        }),
      },
    ],
    toDOM(node: PmNode) {
      return node.attrs.textAlign
        ? ([`h${node.attrs.level}`, { style: `text-align: ${node.attrs.textAlign};` }, 0] as const)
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
    },
    group: 'inline',
    draggable: true,
    parseDOM: [
      {
        tag: 'img[src]',
        getAttrs(dom: HTMLElement | string) {
          if (typeof dom === 'string') return {};
          return {
            src: dom.getAttribute('src') || '',
            alt: dom.getAttribute('alt') || '',
            title: dom.getAttribute('title') || '',
          };
        },
      },
    ],
    toDOM(node: PmNode) {
      return ['img', { src: node.attrs.src, alt: node.attrs.alt, title: node.attrs.title }] as const;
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
    },
    parseDOM: [
      {
        tag: 'span[data-type="equation"]',
        getAttrs(dom: HTMLElement | string) {
          if (typeof dom === 'string') return {};
          const img = dom.querySelector('img');
          return {
            latex: dom.getAttribute('data-latex') || '',
            svgDataUrl: dom.getAttribute('data-svg') || img?.getAttribute('src') || '',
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
          class: 'pm-equation-inline',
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
    },
    parseDOM: [
      {
        tag: 'div[data-type="equation"]',
        getAttrs(dom: HTMLElement | string) {
          if (typeof dom === 'string') return {};
          const img = dom.querySelector('img');
          return {
            latex: dom.getAttribute('data-latex') || '',
            label: dom.getAttribute('data-label') || '',
            svgDataUrl: dom.getAttribute('data-svg') || img?.getAttribute('src') || '',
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
          class: 'pm-equation-block',
          contenteditable: 'false',
          title: 'Duplo clique para editar equação',
        },
        ['div', { class: 'pm-eq-body' }, content],
        ...(node.attrs.label ? [['span', { class: 'pm-eq-label' }, node.attrs.label]] : []),
      ] as any;
    },
  },
  chart_figure: {
    group: 'block',
    atom: true,
    selectable: true,
    attrs: {
      specJson: { default: '' },
      caption: { default: 'Figura 1' },
      sourceNote: { default: 'Elaboração própria' },
      svgDataUrl: { default: '' },
    },
    parseDOM: [
      {
        tag: 'div[data-type="chart-figure"]',
        getAttrs(dom: HTMLElement | string) {
          if (typeof dom === 'string') return {};
          const img = dom.querySelector('img');
          return {
            specJson: dom.getAttribute('data-spec') || '',
            caption: dom.getAttribute('data-caption') || 'Figura',
            sourceNote: dom.getAttribute('data-source') || '',
            svgDataUrl: dom.getAttribute('data-svg') || img?.getAttribute('src') || '',
          };
        },
      },
    ],
    toDOM(node: PmNode) {
      return [
        'div',
        {
          'data-type': 'chart-figure',
          'data-spec': node.attrs.specJson || '',
          'data-caption': node.attrs.caption || '',
          'data-source': node.attrs.sourceNote || '',
          'data-svg': node.attrs.svgDataUrl || '',
          class: 'pm-chart-figure',
          contenteditable: 'false',
          title: 'Duplo clique para editar gráfico / eixo numérico',
        },
        [
          'div',
          { class: 'pm-chart-caption' },
          node.attrs.caption || 'Figura',
        ],
        node.attrs.svgDataUrl
          ? ['img', { src: node.attrs.svgDataUrl, alt: node.attrs.caption, class: 'pm-chart-img' }]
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
const nodesWithLists = addListNodes(baseSchema.spec.nodes, 'paragraph block*', 'block').append(
  baseTableNodes as any
);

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
