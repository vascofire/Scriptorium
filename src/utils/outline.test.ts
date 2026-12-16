import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeFocusActiveBlockIndices,
  computeHierarchicalInsertPlan,
  computeIndentPx,
  countWordsInBlockRange,
  extractCleanText,
  getAllowedInsertKinds,
  getHeadingLevel,
  getSectionRange,
  moveSectionInArray,
  removeBlockOrSectionInArray,
  resolveDocumentOutlinePresentation,
  resolveIsolatedSectionRange,
} from './outline';

test('extractCleanText ignores image resize UI chrome and inline SVG nodes', () => {
  const mkClassList = (classes: string[]) => ({
    contains: (cls: string) => classes.includes(cls),
  });
  const textNode = (v: string) => ({ nodeType: 3, nodeValue: v, childNodes: [] });
  const elNode = (
    tagName: string,
    children: any[],
    opts: { classes?: string[]; attrs?: Record<string, string> } = {}
  ) => ({
    nodeType: 1,
    tagName,
    childNodes: children,
    classList: mkClassList(opts.classes || []),
    getAttribute: (name: string) => opts.attrs?.[name] ?? null,
  });

  const paragraph = elNode('P', [
    textNode('Texto '),
    elNode(
      'SPAN',
      [
        elNode('DIV', [textNode('25%50%75%100%')], {
          classes: ['pm-image-resize-toolbar'],
          attrs: { 'data-pm-ui-chrome': 'true' },
        }),
        elNode('BUTTON', [textNode('Arrastar')], {
          classes: ['pm-image-resize-handle'],
        }),
      ],
      { classes: ['pm-resizable-image-wrap'] }
    ),
    elNode('SVG', [textNode('A(1, 2)')]),
    textNode('real'),
  ]);

  assert.equal(extractCleanText(paragraph), 'Texto real');
});


test('computeIndentPx applies 24px per heading level step', () => {
  assert.equal(computeIndentPx(1), 0);
  assert.equal(computeIndentPx(2), 24);
  assert.equal(computeIndentPx(3), 48);
  assert.equal(computeIndentPx(4), 72);
});

test('getHeadingLevel extracts H1-H6 levels accurately', () => {
  assert.equal(getHeadingLevel('H1'), 1);
  assert.equal(getHeadingLevel('h3'), 3);
  assert.equal(getHeadingLevel('P'), null);
});

test('getSectionRange and moveSectionInArray reorder full sections with child blocks', () => {
  const blocks = [
    { tagName: 'H1', id: 'title' },
    { tagName: 'H2', id: 's1' },
    { tagName: 'P', id: 's1-p1' },
    { tagName: 'H3', id: 's1-sub' },
    { tagName: 'P', id: 's1-sub-p' },
    { tagName: 'H2', id: 's2' },
    { tagName: 'P', id: 's2-p1' },
  ];

  const s1Range = getSectionRange(blocks, 1);
  assert.deepEqual(s1Range, { start: 1, end: 5 });

  // Move section 2 up before section 1
  const movedUp = moveSectionInArray(blocks, 5, 'up');
  assert.deepEqual(
    movedUp.map((b) => b.id),
    ['title', 's2', 's2-p1', 's1', 's1-p1', 's1-sub', 's1-sub-p']
  );

  // Move section 1 down after section 2
  const movedDown = moveSectionInArray(blocks, 1, 'down');
  assert.deepEqual(
    movedDown.map((b) => b.id),
    ['title', 's2', 's2-p1', 's1', 's1-p1', 's1-sub', 's1-sub-p']
  );
});

test('removeBlockOrSectionInArray deletes either single node or entire heading section', () => {
  const blocks = [
    { tagName: 'H1', id: 'title' },
    { tagName: 'H2', id: 's1' },
    { tagName: 'P', id: 's1-p1' },
    { tagName: 'H3', id: 's1-sub' },
    { tagName: 'H2', id: 's2' },
  ];

  const singleRemoved = removeBlockOrSectionInArray(blocks, 1, false);
  assert.deepEqual(
    singleRemoved.map((b) => b.id),
    ['title', 's1-p1', 's1-sub', 's2']
  );

  const sectionRemoved = removeBlockOrSectionInArray(blocks, 1, true);
  assert.deepEqual(
    sectionRemoved.map((b) => b.id),
    ['title', 's2']
  );
});

test('getAllowedInsertKinds enforces strict root, heading, and body rules', () => {
  assert.deepEqual(getAllowedInsertKinds('root', null), ['title']);
  assert.deepEqual(getAllowedInsertKinds('heading', 1), ['subtitle', 'body']);
  assert.deepEqual(getAllowedInsertKinds('heading', 2), ['subtitle', 'body']);
  assert.deepEqual(getAllowedInsertKinds('heading', 6), ['body']);
  assert.deepEqual(getAllowedInsertKinds('body', null), []);
});

test('computeHierarchicalInsertPlan inserts items at end of selected hierarchy and blocks invalid insertions', () => {
  const blocks = [
    { tagName: 'H1' }, // 0: Título 1
    { tagName: 'P' },  // 1: Corpo de Título 1
    { tagName: 'H2' }, // 2: Subtítulo 1.1
    { tagName: 'P' },  // 3: Corpo de Subtítulo 1.1
    { tagName: 'H1' }, // 4: Título 2
    { tagName: 'P' },  // 5: Corpo de Título 2
  ];

  // Root selected: only H1 allowed, appended at end of entire document (index 6)
  assert.deepEqual(computeHierarchicalInsertPlan(blocks, null, 'title'), {
    tagName: 'H1',
    insertAt: 6,
  });
  assert.equal(computeHierarchicalInsertPlan(blocks, null, 'subtitle'), null);
  assert.equal(computeHierarchicalInsertPlan(blocks, null, 'body'), null);

  // H1 (index 0) selected: title disallowed; subtitle creates H2 at end of H1's full hierarchy (4); body creates P at end of direct body (2)
  assert.equal(computeHierarchicalInsertPlan(blocks, 0, 'title'), null);
  assert.deepEqual(computeHierarchicalInsertPlan(blocks, 0, 'subtitle'), {
    tagName: 'H2',
    insertAt: 4,
  });
  assert.deepEqual(computeHierarchicalInsertPlan(blocks, 0, 'body'), {
    tagName: 'P',
    insertAt: 2,
  });

  // H2 (index 2) selected: title disallowed; subtitle creates H3 at end of H2's hierarchy (4); body creates P at end of H2's body (4)
  assert.equal(computeHierarchicalInsertPlan(blocks, 2, 'title'), null);
  assert.deepEqual(computeHierarchicalInsertPlan(blocks, 2, 'subtitle'), {
    tagName: 'H3',
    insertAt: 4,
  });
  assert.deepEqual(computeHierarchicalInsertPlan(blocks, 2, 'body'), {
    tagName: 'P',
    insertAt: 4,
  });

  // Body (index 1) selected: nothing can be inserted
  assert.equal(computeHierarchicalInsertPlan(blocks, 1, 'title'), null);
  assert.equal(computeHierarchicalInsertPlan(blocks, 1, 'subtitle'), null);
  assert.equal(computeHierarchicalInsertPlan(blocks, 1, 'body'), null);
});

test('resolveIsolatedSectionRange isolates single section with subsections and tracks moved sections', () => {
  const blocks = [
    { tagName: 'H1', text: 'Título da Monografia' },
    { tagName: 'H2', text: '1. Introdução' },
    { tagName: 'P', text: 'Contextualização' },
    { tagName: 'H3', text: '1.1 Objetivos' },
    { tagName: 'P', text: 'Objetivo geral' },
    { tagName: 'H2', text: '2. Metodologia' },
    { tagName: 'P', text: 'Procedimentos' },
  ];

  // Isolate 1. Introdução: includes its body and H3 subsection, stops before 2. Metodologia
  const introIso = resolveIsolatedSectionRange(blocks, {
    headingIndex: 1,
    tagName: 'H2',
    text: '1. Introdução',
  });
  assert.deepEqual(introIso, {
    start: 1,
    end: 5,
    headingIndex: 1,
    tagName: 'H2',
    text: '1. Introdução',
  });

  // Replacing target with a different section isolates exclusively the new one
  const methodIso = resolveIsolatedSectionRange(blocks, {
    headingIndex: 5,
    tagName: 'H2',
    text: '2. Metodologia',
  });
  assert.deepEqual(methodIso, {
    start: 5,
    end: 7,
    headingIndex: 5,
    tagName: 'H2',
    text: '2. Metodologia',
  });

  // Moving sections updates resolved start/end range without losing isolation
  const reordered = moveSectionInArray(blocks, 5, 'up');
  const trackedAfterMove = resolveIsolatedSectionRange(reordered, {
    headingIndex: 1,
    tagName: 'H2',
    text: '1. Introdução',
  });
  assert.deepEqual(trackedAfterMove, {
    start: 3,
    end: 7,
    headingIndex: 3,
    tagName: 'H2',
    text: '1. Introdução',
  });

  // Null target disables isolation
  assert.equal(resolveIsolatedSectionRange(blocks, null), null);
});

test('countWordsInBlockRange counts words exclusively inside the isolated section range', () => {
  const blockTexts = [
    'Título Principal',        // 2
    '1. Introdução',           // 2
    'Primeiro parágrafo curto.', // 3
    '2. Conclusão',            // 2
    'Texto final.',            // 2
  ];
  assert.equal(countWordsInBlockRange(blockTexts, null), null);
  assert.equal(countWordsInBlockRange(blockTexts, { start: 1, end: 3 }), 5);
  assert.equal(countWordsInBlockRange(blockTexts, { start: 3, end: 5 }), 4);
});

test('resolveDocumentOutlinePresentation folds title into document name for non-web modes and keeps H1 for web articles', () => {
  const sampleOutline = [
    {
      id: 'node-0',
      kind: 'heading' as const,
      level: 1,
      tagName: 'H1',
      text: 'Mobilidade e coesão nas metrópoles',
      excerpt: 'Mobilidade e coesão nas metrópoles',
      indexInParent: 0,
      hasChildren: true,
    },
    {
      id: 'node-1',
      kind: 'heading' as const,
      level: 2,
      tagName: 'H2',
      text: '1. Introdução',
      excerpt: '1. Introdução',
      indexInParent: 1,
      hasChildren: true,
    },
    {
      id: 'node-2',
      kind: 'body' as const,
      level: 2,
      tagName: 'P',
      text: 'Texto introdutório.',
      excerpt: 'Texto introdutório.',
      indexInParent: 2,
    },
    {
      id: 'node-3',
      kind: 'heading' as const,
      level: 3,
      tagName: 'H3',
      text: '1.1 Objetivos',
      excerpt: '1.1 Objetivos',
      indexInParent: 3,
      hasChildren: false,
    },
    {
      id: 'node-4',
      kind: 'heading' as const,
      level: 2,
      tagName: 'H2',
      text: 'Referências',
      excerpt: 'Referências',
      indexInParent: 4,
      hasChildren: false,
    },
  ];

  // Non-web mode (monografia): H1 document title folded into root document name, omitted from headings, H2 shifted to displayLevel 1
  const mono = resolveDocumentOutlinePresentation(sampleOutline, {
    workMode: 'monografia',
    metaTitle: 'Mobilidade e coesão nas metrópoles',
  });
  assert.equal(mono.isWebArticle, false);
  assert.equal(mono.documentTitleText, 'Mobilidade e coesão nas metrópoles');
  assert.equal(mono.documentTitleNodeIndex, 0);
  assert.equal(mono.primaryHeadingLevel, 2);
  assert.deepEqual(
    mono.items.map((it) => ({
      text: it.node.text,
      displayLevel: it.displayLevel,
      indexInParent: it.node.indexInParent,
    })),
    [
      { text: '1. Introdução', displayLevel: 1, indexInParent: 1 },
      { text: 'Texto introdutório.', displayLevel: 1, indexInParent: 2 },
      { text: '1.1 Objetivos', displayLevel: 2, indexInParent: 3 },
      { text: 'Referências', displayLevel: 1, indexInParent: 4 },
    ]
  );

  // Web article mode: H1 title stays in the headings list and root remains generic
  const web = resolveDocumentOutlinePresentation(sampleOutline, {
    workMode: 'web',
    metaTitle: 'Mobilidade e coesão nas metrópoles',
  });
  assert.equal(web.isWebArticle, true);
  assert.equal(web.documentTitleText, null);
  assert.equal(web.documentTitleNodeIndex, null);
  assert.equal(web.primaryHeadingLevel, 1);
  assert.equal(web.items.length, 5);
  assert.equal(web.items[0].node.text, 'Mobilidade e coesão nas metrópoles');
  assert.equal(web.items[0].displayLevel, 1);

  // Non-web Pattern 1 multi-H1 chapters: keep chapter H1s in headings, still show meta.title in document name
  const pattern1Outline = [
    {
      id: 'node-0',
      kind: 'heading' as const,
      level: 1,
      tagName: 'H1',
      text: '1. Introdução',
      excerpt: '1. Introdução',
      indexInParent: 0,
    },
    {
      id: 'node-1',
      kind: 'heading' as const,
      level: 1,
      tagName: 'H1',
      text: '2. Metodologia',
      excerpt: '2. Metodologia',
      indexInParent: 1,
    },
  ];
  const pattern1 = resolveDocumentOutlinePresentation(pattern1Outline, {
    workMode: 'dissertacao',
    metaTitle: 'Estudo Longitudinal',
  });
  assert.equal(pattern1.documentTitleText, 'Estudo Longitudinal');
  assert.equal(pattern1.documentTitleNodeIndex, null);
  assert.equal(pattern1.primaryHeadingLevel, 1);
  assert.deepEqual(
    pattern1.items.map((it) => it.node.text),
    ['1. Introdução', '2. Metodologia']
  );

  // Root insertion in Pattern 2 targets H2 rather than creating a duplicate H1 title
  assert.deepEqual(
    computeHierarchicalInsertPlan(
      [{ tagName: 'H1' }, { tagName: 'H2' }],
      null,
      'title',
      2
    ),
    { tagName: 'H2', insertAt: 2 }
  );
});

test('computeFocusActiveBlockIndices dims chapters on H1 title and isolates active paragraph + owning heading', () => {
  const blocks = [
    { tagName: 'H1' }, // 0: Document title (Pattern 2)
    { tagName: 'H2' }, // 1: 1. Introdução
    { tagName: 'P' },  // 2: First paragraph
    { tagName: 'P' },  // 3: Second paragraph
    { tagName: 'H3' }, // 4: 1.1 Objetivos
    { tagName: 'P' },  // 5: Subsection paragraph
    { tagName: 'H2' }, // 6: 2. Metodologia
    { tagName: 'P' },  // 7: Methodology paragraph
  ];

  // Cursor on Pattern 2 H1 title -> only index 0 stays active, all chapters/paragraphs dim
  assert.deepEqual(
    Array.from(computeFocusActiveBlockIndices(blocks, 0)).sort((a, b) => a - b),
    [0]
  );

  // Cursor on H2 heading -> only that heading stays active
  assert.deepEqual(
    Array.from(computeFocusActiveBlockIndices(blocks, 1)).sort((a, b) => a - b),
    [1]
  );

  // Cursor on second paragraph (3) -> active paragraph + owning H2 (1); sibling paragraph (2) and other sections dim
  assert.deepEqual(
    Array.from(computeFocusActiveBlockIndices(blocks, 3)).sort((a, b) => a - b),
    [1, 3]
  );

  // Cursor on subsection paragraph (5) -> active paragraph + nearest owning H3 (4)
  assert.deepEqual(
    Array.from(computeFocusActiveBlockIndices(blocks, 5)).sort((a, b) => a - b),
    [4, 5]
  );

  // Focus Mode + Section Isolation bounds [1, 6): cursor on paragraph 2 focuses [1, 2] while clamping out-of-range fallback to bounds.start
  assert.deepEqual(
    Array.from(computeFocusActiveBlockIndices(blocks, 2, { start: 1, end: 6 })).sort((a, b) => a - b),
    [1, 2]
  );
  assert.deepEqual(
    Array.from(computeFocusActiveBlockIndices(blocks, 7, { start: 1, end: 6 })).sort((a, b) => a - b),
    [1]
  );
});

test('resolveDocumentOutlinePresentation mirrors numberedSections state (standard & ABNT) in Estrutura items', () => {
  const unnumberedOutline = [
    {
      id: 'node-0',
      kind: 'heading' as const,
      level: 1,
      tagName: 'H1',
      text: 'Mobilidade urbana sustentável',
      excerpt: 'Mobilidade urbana sustentável',
      indexInParent: 0,
      hasChildren: true,
    },
    {
      id: 'node-1',
      kind: 'heading' as const,
      level: 2,
      tagName: 'H2',
      text: 'Introdução',
      excerpt: 'Introdução',
      indexInParent: 1,
      hasChildren: true,
    },
    {
      id: 'node-2',
      kind: 'body' as const,
      level: 2,
      tagName: 'P',
      text: 'Texto de abertura.',
      excerpt: 'Texto de abertura.',
      indexInParent: 2,
    },
    {
      id: 'node-3',
      kind: 'heading' as const,
      level: 3,
      tagName: 'H3',
      text: 'Objetivos específicos',
      excerpt: 'Objetivos específicos',
      indexInParent: 3,
      hasChildren: false,
    },
    {
      id: 'node-4',
      kind: 'heading' as const,
      level: 2,
      tagName: 'H2',
      text: 'Metodologia',
      excerpt: 'Metodologia',
      indexInParent: 4,
      hasChildren: false,
    },
    {
      id: 'node-5',
      kind: 'heading' as const,
      level: 2,
      tagName: 'H2',
      text: 'Referências',
      excerpt: 'Referências',
      indexInParent: 5,
      hasChildren: false,
    },
  ];

  // Numbering OFF: no prefixes added
  const offState = resolveDocumentOutlinePresentation(unnumberedOutline, {
    workMode: 'monografia',
    metaTitle: 'Mobilidade urbana sustentável',
    numberedSections: false,
  });
  assert.deepEqual(
    offState.items.map((it) => it.displayText),
    ['Introdução', 'Texto de abertura.', 'Objetivos específicos', 'Metodologia', 'Referências']
  );

  // Numbering ON (standard): adds "1. ", "1.1 ", "2. ", keeps Referências unnumbered
  const onStandard = resolveDocumentOutlinePresentation(unnumberedOutline, {
    workMode: 'monografia',
    metaTitle: 'Mobilidade urbana sustentável',
    numberedSections: true,
    isAbntNumbering: false,
  });
  assert.deepEqual(
    onStandard.items.map((it) => it.displayText),
    ['1. Introdução', 'Texto de abertura.', '1.1 Objetivos específicos', '2. Metodologia', 'Referências']
  );

  // Numbering ON (ABNT NBR 6024): omits trailing dot on primary sections ("1 Introdução")
  const onAbnt = resolveDocumentOutlinePresentation(unnumberedOutline, {
    workMode: 'monografia',
    metaTitle: 'Mobilidade urbana sustentável',
    numberedSections: true,
    isAbntNumbering: true,
  });
  assert.deepEqual(
    onAbnt.items.map((it) => it.displayText),
    ['1 Introdução', 'Texto de abertura.', '1.1 Objetivos específicos', '2 Metodologia', 'Referências']
  );
});

