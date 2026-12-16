import type { InsertItemKind, OutlineNode, OutlineTargetKind } from '../types/editor';
import {
  computeEditorHeadingNumbering,
  findManualPrefixPunctuationSpan,
} from './sectionBreakPolicy';

export const INDENT_PX_PER_LEVEL = 24;

export function getHeadingLevel(tagName: string): number | null {
  const m = /^H([1-6])$/i.exec(tagName);
  return m ? Number(m[1]) : null;
}

export function getAllowedInsertKinds(
  targetKind: OutlineTargetKind,
  headingLevel: number | null
): InsertItemKind[] {
  if (targetKind === 'root') {
    return ['title'];
  }
  if (targetKind === 'heading' && headingLevel !== null) {
    return headingLevel < 6 ? ['subtitle', 'body'] : ['body'];
  }
  // Body blocks cannot contain nested headings or sub-blocks
  return [];
}

export function computeIndentPx(level: number): number {
  return Math.max(0, level - 1) * INDENT_PX_PER_LEVEL;
}

export function applyIndentation(root: HTMLElement): void {
  let currentLevel = 1;
  Array.from(root.children).forEach((child) => {
    const el = child as HTMLElement;
    const hLevel = getHeadingLevel(el.tagName);
    if (hLevel !== null) {
      currentLevel = hLevel;
      el.style.marginLeft = `${computeIndentPx(hLevel)}px`;
    } else {
      el.style.marginLeft = `${computeIndentPx(currentLevel)}px`;
    }
  });
}

interface ReadableDomNode {
  nodeType: number;
  nodeValue?: string | null;
  tagName?: string;
  childNodes: ArrayLike<ReadableDomNode>;
  getAttribute?: (name: string) => string | null;
  classList?: { contains: (cls: string) => boolean };
}

function isIgnoredUiChromeElement(node: ReadableDomNode): boolean {
  if (node.nodeType !== 1) return false;
  const tag = (node.tagName || '').toLowerCase();
  if (tag === 'svg') return true;
  if (node.getAttribute?.('data-pm-ui-chrome') === 'true') return true;
  if (
    node.classList?.contains('pm-image-resize-toolbar') ||
    node.classList?.contains('pm-image-resize-handle')
  ) {
    return true;
  }
  return false;
}

export function extractCleanText(node: ReadableDomNode | null | undefined): string {
  if (!node) return '';
  if (node.nodeType === 3) {
    return node.nodeValue || '';
  }
  if (isIgnoredUiChromeElement(node)) {
    return '';
  }
  let out = '';
  const children = node.childNodes;
  for (let i = 0; i < children.length; i++) {
    out += extractCleanText(children[i]);
  }
  return out;
}

export function extractCleanRootText(root: HTMLElement | null | undefined): string {
  if (!root) return '';
  const blocks = Array.from(root.children);
  if (blocks.length === 0) {
    return extractCleanText(root as unknown as ReadableDomNode).trim();
  }
  return blocks
    .map((child) => extractCleanText(child as unknown as ReadableDomNode).trim())
    .filter(Boolean)
    .join('\n');
}

export function extractOutlineFromRoot(root: HTMLElement): OutlineNode[] {
  const nodes: OutlineNode[] = [];
  let currentHeadingLevel = 1;

  Array.from(root.children).forEach((child, idx) => {
    const el = child as HTMLElement;
    const hLevel = getHeadingLevel(el.tagName);
    const rawText = extractCleanText(el as unknown as ReadableDomNode).trim();

    if (hLevel !== null) {
      currentHeadingLevel = hLevel;
      nodes.push({
        id: `node-${idx}`,
        kind: 'heading',
        level: hLevel,
        tagName: el.tagName.toUpperCase(),
        text: rawText || `(Sem título H${hLevel})`,
        excerpt: rawText,
        indexInParent: idx,
      });
    } else if (
      rawText.length > 0 ||
      el.tagName === 'TABLE' ||
      el.tagName === 'PRE' ||
      el.tagName === 'FIGURE' ||
      Boolean(el.querySelector('img'))
    ) {
      const imgEl = el.querySelector('img');
      const imgAlt = imgEl?.getAttribute('alt')?.trim() || '';
      const figCaption =
        el.tagName === 'FIGURE'
          ? el.querySelector('figcaption')?.textContent?.trim() || ''
          : '';
      const label =
        el.tagName === 'TABLE'
          ? '[Tabela]'
          : el.tagName === 'PRE'
          ? '[Bloco de código]'
          : el.tagName === 'FIGURE'
          ? figCaption
            ? figCaption.slice(0, 68) + (figCaption.length > 68 ? '…' : '')
            : '[Figura]'
          : rawText.length > 0
          ? rawText.slice(0, 68) + (rawText.length > 68 ? '…' : '')
          : imgAlt
          ? `[Imagem: ${imgAlt.slice(0, 52)}]`
          : '[Imagem]';
      nodes.push({
        id: `node-${idx}`,
        kind: 'body',
        level: currentHeadingLevel,
        tagName: el.tagName.toUpperCase(),
        text: label,
        excerpt: label,
        indexInParent: idx,
      });
    }
  });

  // Mark headings that have following child nodes (subheadings or body)
  for (let i = 0; i < nodes.length; i++) {
    if (nodes[i].kind === 'heading') {
      const next = nodes[i + 1];
      nodes[i].hasChildren =
        !!next && (next.kind === 'body' || (next.kind === 'heading' && next.level > nodes[i].level));
    }
  }

  return nodes;
}

// Pure index-based section range calculation (testable in Node without DOM)
export interface PureBlockDescriptor {
  tagName: string;
}

export function getSectionRange(
  blocks: PureBlockDescriptor[],
  headingIndex: number
): { start: number; end: number } | null {
  if (headingIndex < 0 || headingIndex >= blocks.length) return null;
  const hLevel = getHeadingLevel(blocks[headingIndex].tagName);
  if (hLevel === null) return null;

  let end = headingIndex + 1;
  while (end < blocks.length) {
    const nextLvl = getHeadingLevel(blocks[end].tagName);
    if (nextLvl !== null && nextLvl <= hLevel) break;
    end++;
  }
  return { start: headingIndex, end }; // [start, end)
}

export function moveSectionInArray<T extends PureBlockDescriptor>(
  blocks: T[],
  headingIndex: number,
  direction: 'up' | 'down'
): T[] {
  const range = getSectionRange(blocks, headingIndex);
  if (!range) return blocks;

  const hLevel = getHeadingLevel(blocks[headingIndex].tagName)!;
  const sectionSlice = blocks.slice(range.start, range.end);

  if (direction === 'up') {
    // Find previous heading with level <= hLevel, or fallback to previous block
    let prevHeadingIdx = -1;
    for (let i = range.start - 1; i >= 0; i--) {
      const lvl = getHeadingLevel(blocks[i].tagName);
      if (lvl !== null && lvl <= hLevel) {
        prevHeadingIdx = i;
        break;
      }
    }
    const insertAt = prevHeadingIdx >= 0 ? prevHeadingIdx : Math.max(0, range.start - 1);
    if (insertAt === range.start) return blocks;

    const before = blocks.slice(0, insertAt);
    const between = blocks.slice(insertAt, range.start);
    const after = blocks.slice(range.end);
    return [...before, ...sectionSlice, ...between, ...after];
  } else {
    // Down: find next section range after range.end
    if (range.end >= blocks.length) return blocks;
    const nextLvl = getHeadingLevel(blocks[range.end].tagName);
    let afterNextEnd = range.end + 1;
    if (nextLvl !== null) {
      const nextRange = getSectionRange(blocks, range.end);
      if (nextRange) afterNextEnd = nextRange.end;
    }
    const before = blocks.slice(0, range.start);
    const middle = blocks.slice(range.end, afterNextEnd);
    const tail = blocks.slice(afterNextEnd);
    return [...before, ...middle, ...sectionSlice, ...tail];
  }
}

export function moveSectionDOM(
  root: HTMLElement,
  headingIndex: number,
  direction: 'up' | 'down'
): boolean {
  const children = Array.from(root.children);
  const range = getSectionRange(children, headingIndex);
  if (!range) return false;

  const hLevel = getHeadingLevel(children[headingIndex].tagName)!;
  const sectionEls = children.slice(range.start, range.end);

  if (direction === 'up') {
    if (range.start === 0) return false;
    let prevHeadingIdx = -1;
    for (let i = range.start - 1; i >= 0; i--) {
      const lvl = getHeadingLevel(children[i].tagName);
      if (lvl !== null && lvl <= hLevel) {
        prevHeadingIdx = i;
        break;
      }
    }
    const targetIdx = prevHeadingIdx >= 0 ? prevHeadingIdx : range.start - 1;
    const refNode = children[targetIdx];
    sectionEls.forEach((el) => root.insertBefore(el, refNode));
    return true;
  } else {
    if (range.end >= children.length) return false;
    const nextEl = children[range.end];
    const nextLvl = getHeadingLevel(nextEl.tagName);
    let insertBeforeNode: ChildNode | null = null;
    if (nextLvl !== null) {
      const nextRange = getSectionRange(children, range.end);
      insertBeforeNode = nextRange && nextRange.end < children.length ? children[nextRange.end] : null;
    } else {
      insertBeforeNode = range.end + 1 < children.length ? children[range.end + 1] : null;
    }
    sectionEls.forEach((el) => root.insertBefore(el, insertBeforeNode));
    return true;
  }
}

export function moveBlockDOM(
  root: HTMLElement,
  blockIndex: number,
  direction: 'up' | 'down'
): boolean {
  const children = Array.from(root.children);
  if (blockIndex < 0 || blockIndex >= children.length) return false;
  const el = children[blockIndex];
  if (direction === 'up') {
    if (blockIndex === 0) return false;
    root.insertBefore(el, children[blockIndex - 1]);
    return true;
  } else {
    if (blockIndex >= children.length - 1) return false;
    const afterNext = blockIndex + 2 < children.length ? children[blockIndex + 2] : null;
    root.insertBefore(el, afterNext);
    return true;
  }
}

// Guarded heading level change (prevents stale element replaceChild null error)
export function changeHeadingLevelDOM(
  root: HTMLElement,
  headingIndex: number,
  delta: -1 | 1
): boolean {
  const el = root.children[headingIndex] as HTMLElement | undefined;
  if (!el || el.parentElement !== root) return false;
  const currentLvl = getHeadingLevel(el.tagName);
  if (currentLvl === null) return false;
  const nextLvl = Math.min(6, Math.max(1, currentLvl + delta));
  if (nextLvl === currentLvl) return false;

  const replacement = document.createElement(`h${nextLvl}`);
  replacement.innerHTML = el.innerHTML;
  root.replaceChild(replacement, el);
  return true;
}

export function removeBlockOrSectionInArray<T extends PureBlockDescriptor>(
  blocks: T[],
  index: number,
  includeSectionChildren: boolean
): T[] {
  if (index < 0 || index >= blocks.length) return blocks;
  if (includeSectionChildren) {
    const range = getSectionRange(blocks, index);
    if (range) {
      return [...blocks.slice(0, range.start), ...blocks.slice(range.end)];
    }
  }
  return [...blocks.slice(0, index), ...blocks.slice(index + 1)];
}

export function removeNodeFromDOM(
  root: HTMLElement,
  indexInParent: number,
  includeSectionChildren: boolean
): boolean {
  const children = Array.from(root.children);
  if (indexInParent < 0 || indexInParent >= children.length) return false;
  const target = children[indexInParent];
  const isHeading = getHeadingLevel(target.tagName) !== null;

  if (isHeading && includeSectionChildren) {
    const range = getSectionRange(children, indexInParent);
    if (range) {
      for (let i = range.end - 1; i >= range.start; i--) {
        children[i].remove();
      }
      if (root.children.length === 0) {
        root.innerHTML = '<p><br></p>';
      }
      return true;
    }
  }

  target.remove();
  if (root.children.length === 0) {
    root.innerHTML = '<p><br></p>';
  }
  return true;
}

export function computeHierarchicalInsertPlan(
  blocks: PureBlockDescriptor[],
  selectedIndex: number | null,
  insertKind: InsertItemKind,
  primaryHeadingLevel: 1 | 2 = 1
): { tagName: string; insertAt: number } | null {
  // Rule 4 & Rule 5: Top-level sections can ONLY be inserted from Documento root, at the end of the document
  if (selectedIndex === null) {
    if (insertKind !== 'title') return null;
    return { tagName: `H${primaryHeadingLevel}`, insertAt: blocks.length };
  }

  if (selectedIndex < 0 || selectedIndex >= blocks.length) {
    return null;
  }

  const selectedLevel = getHeadingLevel(blocks[selectedIndex].tagName);
  // Rule 2: Body blocks cannot insert any child/nested item
  if (selectedLevel === null) {
    return null;
  }

  // Rule 1 & Rule 3: Titles (H1) cannot be inserted inside a Título or Subtítulo
  if (insertKind === 'title') {
    return null;
  }

  const range = getSectionRange(blocks, selectedIndex);
  if (!range) return null;

  if (insertKind === 'subtitle') {
    if (selectedLevel >= 6) return null;
    // Subtitle (strictly one level deeper) goes at the end of the selected heading's hierarchy
    return {
      tagName: `H${selectedLevel + 1}`,
      insertAt: range.end,
    };
  }

  // Body block goes at the end of the selected heading's direct body (before any nested subheadings)
  let directEnd = selectedIndex + 1;
  while (directEnd < range.end) {
    if (getHeadingLevel(blocks[directEnd].tagName) !== null) break;
    directEnd++;
  }
  return {
    tagName: 'P',
    insertAt: directEnd,
  };
}

export function insertNodeFromPlanDOM(
  root: HTMLElement,
  selectedIndex: number | null,
  insertKind: InsertItemKind,
  text: string,
  primaryHeadingLevel: 1 | 2 = 1
): HTMLElement | null {
  let children = Array.from(root.children);
  // Clean single blank placeholder paragraph when inserting first title from root
  if (
    selectedIndex === null &&
    insertKind === 'title' &&
    children.length === 1 &&
    getHeadingLevel(children[0].tagName) === null &&
    (children[0].textContent || '').trim() === ''
  ) {
    children[0].remove();
    children = [];
  }

  const plan = computeHierarchicalInsertPlan(
    children,
    selectedIndex,
    insertKind,
    primaryHeadingLevel
  );
  if (!plan) return null;

  const newEl = document.createElement(plan.tagName.toLowerCase());
  const hLevel = getHeadingLevel(plan.tagName);
  if (hLevel !== null) {
    newEl.textContent =
      text.trim() ||
      (hLevel === 1
        ? 'Novo título'
        : insertKind === 'title'
        ? 'Nova secção'
        : `Subtítulo H${hLevel}`);
  } else {
    newEl.textContent = text.trim() || 'Novo parágrafo de texto.';
  }

  const refNode = plan.insertAt < children.length ? children[plan.insertAt] : null;
  root.insertBefore(newEl, refNode);
  return newEl;
}

export function computeFocusActiveBlockIndices(
  blocks: readonly { tagName: string }[],
  activeIndex: number,
  bounds?: { start: number; end: number } | null
): Set<number> {
  const active = new Set<number>();
  if (blocks.length === 0) return active;

  const minIdx = bounds ? Math.max(0, bounds.start) : 0;
  const maxIdx = bounds ? Math.min(blocks.length, bounds.end) : blocks.length;
  if (maxIdx <= minIdx) return active;

  let clampedActive = activeIndex;
  if (clampedActive < minIdx || clampedActive >= maxIdx) {
    clampedActive = minIdx;
  }

  active.add(clampedActive);

  // When cursor is on a body block, also keep its nearest preceding heading crisp for orientation
  // while dimming sibling paragraphs and other sections. When cursor is on a heading, focus only that heading.
  const isHeading = getHeadingLevel(blocks[clampedActive]?.tagName || '') !== null;
  if (!isHeading) {
    for (let i = clampedActive - 1; i >= minIdx; i--) {
      if (getHeadingLevel(blocks[i]?.tagName || '') !== null) {
        active.add(i);
        break;
      }
    }
  }

  return active;
}

export function applyFocusModeClasses(
  root: HTMLElement,
  focusMode: boolean,
  selectionNode: Node | null
): void {
  const children = Array.from(root.children) as HTMLElement[];
  if (!focusMode) {
    children.forEach((el) => {
      el.classList.remove('focus-dimmed', 'focus-active');
    });
    return;
  }

  let activeIdx = -1;
  if (selectionNode) {
    let cur: Node | null = selectionNode;
    while (cur && cur.parentElement !== root) {
      cur = cur.parentElement;
    }
    if (cur && cur.parentElement === root) {
      activeIdx = children.indexOf(cur as HTMLElement);
    }
  }
  if (activeIdx === -1) activeIdx = 0;

  const activeRange = computeFocusActiveBlockIndices(children, activeIdx);

  children.forEach((el, idx) => {
    if (activeRange.has(idx)) {
      el.classList.add('focus-active');
      el.classList.remove('focus-dimmed');
    } else {
      el.classList.add('focus-dimmed');
      el.classList.remove('focus-active');
    }
  });
}

export function countOccurrencesInRoot(root: HTMLElement, query: string): number {
  if (!query) return 0;
  const text = extractCleanRootText(root);
  const escaped = query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const matches = text.match(new RegExp(escaped, 'gi'));
  return matches ? matches.length : 0;
}

// Replaces occurrences only inside Text nodes (never breaking HTML tags or NodeView UI chrome)
export function replaceAllInTextNodes(
  root: HTMLElement,
  query: string,
  replacement: string
): number {
  if (!query) return 0;
  const escaped = query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const regex = new RegExp(escaped, 'gi');
  let count = 0;

  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null);
  const textNodes: Text[] = [];
  let current = walker.nextNode();
  while (current) {
    const parent = current.parentElement;
    if (
      !parent ||
      !parent.closest('[data-pm-ui-chrome="true"], .pm-image-resize-toolbar, .pm-image-resize-handle, svg')
    ) {
      textNodes.push(current as Text);
    }
    current = walker.nextNode();
  }

  for (const node of textNodes) {
    const val = node.nodeValue || '';
    const matches = val.match(regex);
    if (matches && matches.length > 0) {
      count += matches.length;
      node.nodeValue = val.replace(regex, replacement);
    }
  }
  return count;
}

export interface IsolatedSectionTarget {
  headingIndex: number;
  tagName: string;
  text: string;
}

export interface IsolatedSectionResolution {
  start: number;
  end: number;
  headingIndex: number;
  tagName: string;
  text: string;
}

export function resolveIsolatedSectionRange<T extends { tagName: string; text?: string }>(
  blocks: T[],
  target: IsolatedSectionTarget | null
): IsolatedSectionResolution | null {
  if (!target || blocks.length === 0) return null;
  const normTag = target.tagName.toUpperCase();
  const normText = target.text.trim();

  let resolvedIdx = -1;
  const direct = blocks[target.headingIndex];
  if (
    direct &&
    getHeadingLevel(direct.tagName) !== null &&
    direct.tagName.toUpperCase() === normTag &&
    (direct.text || '').trim() === normText
  ) {
    resolvedIdx = target.headingIndex;
  } else {
    resolvedIdx = blocks.findIndex(
      (b) =>
        getHeadingLevel(b.tagName) !== null &&
        b.tagName.toUpperCase() === normTag &&
        (b.text || '').trim() === normText
    );
    if (resolvedIdx === -1 && normText) {
      resolvedIdx = blocks.findIndex(
        (b) => getHeadingLevel(b.tagName) !== null && (b.text || '').trim() === normText
      );
    }
  }

  if (resolvedIdx < 0) return null;
  const range = getSectionRange(blocks, resolvedIdx);
  if (!range) return null;
  const block = blocks[resolvedIdx];
  return {
    start: range.start,
    end: range.end,
    headingIndex: resolvedIdx,
    tagName: block.tagName,
    text: (block.text || '').trim() || normText,
  };
}

export function countWordsInBlockRange(
  blockPlainTexts: string[],
  range: { start: number; end: number } | null
): number | null {
  if (!range) return null;
  const start = Math.max(0, range.start);
  const end = Math.min(blockPlainTexts.length, range.end);
  if (end <= start) return 0;
  let total = 0;
  for (let i = start; i < end; i++) {
    const clean = (blockPlainTexts[i] || '').trim();
    if (clean) {
      total += clean.split(/\s+/).filter(Boolean).length;
    }
  }
  return total;
}

export interface OutlinePresentationItem {
  node: OutlineNode;
  displayLevel: number;
  displayPrefix: string;
  displayText: string;
}

export interface DocumentOutlinePresentation {
  isWebArticle: boolean;
  documentTitleText: string | null;
  documentTitleNodeIndex: number | null;
  primaryHeadingLevel: 1 | 2;
  items: OutlinePresentationItem[];
}

const OUTLINE_LEADING_NUM_RX = /^\s*(?:\d+(?:\.\d+)*[.)]?|\d+\s+[-–—])\s+/;
const OUTLINE_SECTION_KEYWORD_RX =
  /^(?:introdu[cç][aã]o(?:\s+geral)?|introduction|refer[eê]ncias(?:\s+bibliogr[aá]ficas)?|bibliografia|references|conclus[aã]o|conclusion)\b/i;

/**
 * Resolves how the Outline tree ("Estrutura") should represent the document root
 * and heading hierarchy based on whether the work is a web article or not.
 *
 * - For web articles (`workMode === 'web'`), all H1..H6 headings remain in the
 *   headings list and the root keeps its generic label.
 * - For non-web modes (monografia, dissertação, tese, artigo científico, etc.),
 *   a leading document title H1 is folded into the root document name and
 *   excluded from the headings list, shifting Pattern-2 H2+ sections up one
 *   visual level so chapters sit directly under the document root.
 */
export function resolveDocumentOutlinePresentation(
  outline: OutlineNode[],
  options: {
    workMode?: string;
    metaTitle?: string;
    numberedSections?: boolean;
    isAbntNumbering?: boolean;
  } = {}
): DocumentOutlinePresentation {
  const isWebArticle = options.workMode === 'web';
  const headingNumbering = computeEditorHeadingNumbering(
    outline.map((n) => ({ tagName: n.tagName, text: n.text })),
    {
      enabled: Boolean(options.numberedSections),
      isAbnt: Boolean(options.isAbntNumbering),
    }
  );

  const buildDisplayFields = (node: OutlineNode, idx: number) => {
    if (node.kind !== 'heading') {
      return { displayPrefix: '', displayText: node.text };
    }
    const entry = headingNumbering.get(idx);
    let bodyText = node.text;
    if (
      options.numberedSections &&
      options.isAbntNumbering &&
      entry &&
      !entry.isUnnumbered &&
      entry.hasManualPrefix
    ) {
      const punctSpan = findManualPrefixPunctuationSpan(node.text);
      if (punctSpan) {
        bodyText = node.text.slice(0, punctSpan.start) + node.text.slice(punctSpan.end);
      }
    }
    const displayPrefix = entry?.visualPrefix || '';
    return {
      displayPrefix,
      displayText: displayPrefix ? `${displayPrefix}${bodyText}` : bodyText,
    };
  };

  if (isWebArticle) {
    return {
      isWebArticle: true,
      documentTitleText: null,
      documentTitleNodeIndex: null,
      primaryHeadingLevel: 1,
      items: outline.map((node, idx) => ({
        node,
        displayLevel: node.level,
        ...buildDisplayFields(node, idx),
      })),
    };
  }

  const h1Nodes = outline.filter((n) => n.kind === 'heading' && n.level === 1);
  const h2Nodes = outline.filter((n) => n.kind === 'heading' && n.level === 2);
  const metaTitleClean = (options.metaTitle || '').trim();

  let titleNode: OutlineNode | null = null;
  if (h1Nodes.length === 1) {
    const onlyH1 = h1Nodes[0];
    const cleanH1 = onlyH1.text.trim();
    const h1MatchesMeta =
      Boolean(metaTitleClean) && cleanH1.toLowerCase() === metaTitleClean.toLowerCase();
    const isNumberedOrSectionH1 =
      OUTLINE_LEADING_NUM_RX.test(cleanH1) || OUTLINE_SECTION_KEYWORD_RX.test(cleanH1);

    if (h2Nodes.length >= 2 && onlyH1.indexInParent < h2Nodes[0].indexInParent) {
      titleNode = onlyH1;
    } else if (
      h2Nodes.length === 1 &&
      onlyH1.indexInParent < h2Nodes[0].indexInParent &&
      !OUTLINE_LEADING_NUM_RX.test(cleanH1)
    ) {
      titleNode = onlyH1;
    } else if (h1MatchesMeta) {
      titleNode = onlyH1;
    } else if (h2Nodes.length === 0 && !isNumberedOrSectionH1) {
      titleNode = onlyH1;
    }
  } else if (h1Nodes.length >= 2 && metaTitleClean) {
    const firstH1 = h1Nodes[0];
    const cleanFirst = firstH1.text.trim();
    if (
      cleanFirst.toLowerCase() === metaTitleClean.toLowerCase() &&
      !OUTLINE_LEADING_NUM_RX.test(cleanFirst)
    ) {
      titleNode = firstH1;
    }
  }

  const documentTitleNodeIndex = titleNode ? titleNode.indexInParent : null;
  const primaryHeadingLevel: 1 | 2 =
    titleNode !== null && h1Nodes.length === 1 ? 2 : 1;

  const titleFromNode =
    titleNode && titleNode.text.trim() && titleNode.text.trim() !== '(Sem título H1)'
      ? titleNode.text.trim()
      : null;
  const documentTitleText = titleFromNode || metaTitleClean || null;

  const items: OutlinePresentationItem[] = [];
  outline.forEach((node, idx) => {
    if (documentTitleNodeIndex !== null && node.indexInParent === documentTitleNodeIndex) {
      return;
    }
    const displayLevel =
      primaryHeadingLevel === 2
        ? node.kind === 'heading'
          ? Math.max(1, node.level - 1)
          : Math.max(0, node.level - 1)
        : node.level;
    items.push({
      node,
      displayLevel,
      ...buildDisplayFields(node, idx),
    });
  });

  return {
    isWebArticle: false,
    documentTitleText,
    documentTitleNodeIndex,
    primaryHeadingLevel,
    items,
  };
}



