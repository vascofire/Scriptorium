import JSZip from 'jszip';

function escapeHtml(text: string): string {
  return (text || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function getLocalName(node: Element): string {
  return node.localName || node.nodeName.split(':').pop() || '';
}

function getAttr(el: Element, name: string): string {
  return el.getAttribute(`w:${name}`) || el.getAttribute(name) || '';
}

function findDirectChildren(parent: Element, localName: string): Element[] {
  return Array.from(parent.children).filter((c) => getLocalName(c) === localName);
}

function findFirstDirectChild(parent: Element, localName: string): Element | undefined {
  return Array.from(parent.children).find((c) => getLocalName(c) === localName);
}

function parseRunsToHtml(container: Element): string {
  let out = '';
  for (const child of Array.from(container.children)) {
    const name = getLocalName(child);
    if (name === 'r') {
      const rPr = findFirstDirectChild(child, 'rPr');
      let bold = false;
      let italic = false;
      let underline = false;
      let sup = false;
      let sub = false;

      if (rPr) {
        const bEl = findFirstDirectChild(rPr, 'b');
        bold = Boolean(bEl && getAttr(bEl, 'val') !== '0' && getAttr(bEl, 'val') !== 'false');
        const iEl = findFirstDirectChild(rPr, 'i');
        italic = Boolean(iEl && getAttr(iEl, 'val') !== '0' && getAttr(iEl, 'val') !== 'false');
        const uEl = findFirstDirectChild(rPr, 'u');
        underline = Boolean(uEl && getAttr(uEl, 'val') !== 'none');
        const vaEl = findFirstDirectChild(rPr, 'vertAlign');
        const vaVal = vaEl ? getAttr(vaEl, 'val') : '';
        sup = vaVal === 'superscript';
        sub = vaVal === 'subscript';
      }

      let runText = '';
      for (const piece of Array.from(child.children)) {
        const pName = getLocalName(piece);
        if (pName === 't') {
          runText += escapeHtml(piece.textContent || '');
        } else if (pName === 'tab') {
          runText += ' ';
        } else if (pName === 'br') {
          runText += '<br />';
        }
      }

      if (!runText) continue;
      if (sup) runText = `<sup>${runText}</sup>`;
      if (sub) runText = `<sub>${runText}</sub>`;
      if (underline) runText = `<u>${runText}</u>`;
      if (italic) runText = `<em>${runText}</em>`;
      if (bold) runText = `<strong>${runText}</strong>`;
      out += runText;
    } else if (name === 'hyperlink') {
      out += parseRunsToHtml(child);
    }
  }
  return out;
}

function headingLevelFromStyle(styleVal: string): number | null {
  const clean = styleVal.trim().toLowerCase();
  const m = /^(?:heading|t[ií]tulo)\s*([1-6])$/.exec(clean);
  if (m) return Number(m[1]);
  if (clean === 'title') return 1;
  if (clean === 'subtitle') return 2;
  return null;
}

function parseTableElementToHtml(tblEl: Element): string {
  const rows = findDirectChildren(tblEl, 'tr');
  if (rows.length === 0) return '';
  const rowHtmls = rows.map((tr, rIdx) => {
    const cells = findDirectChildren(tr, 'tc');
    const tag = rIdx === 0 ? 'th' : 'td';
    const cellHtml = cells
      .map((tc) => {
        const ps = findDirectChildren(tc, 'p');
        const inner = ps.map((p) => parseRunsToHtml(p).trim()).filter(Boolean).join('<br />');
        return `<${tag}><p>${inner || '&nbsp;'}</p></${tag}>`;
      })
      .join('');
    return `<tr>${cellHtml}</tr>`;
  });
  if (rowHtmls.length === 1) {
    return `<table><thead>${rowHtmls[0]}</thead><tbody></tbody></table>`;
  }
  return `<table><thead>${rowHtmls[0]}</thead><tbody>${rowHtmls.slice(1).join('')}</tbody></table>`;
}

export function parseDocxXmlToHtml(documentXml: string): {
  html: string;
  title: string;
} {
  if (typeof DOMParser === 'undefined') {
    throw new Error('DOMParser indisponível para importar DOCX.');
  }
  const dom = new DOMParser().parseFromString(documentXml, 'application/xml');
  const root = dom.documentElement;
  const body = Array.from(root.children).find((c) => getLocalName(c) === 'body');
  if (!body) {
    return { html: '<p></p>', title: '' };
  }

  const blocks: string[] = [];
  let inferredTitle = '';
  let activeListTag: 'ul' | 'ol' | null = null;
  let activeListItems: string[] = [];

  const flushList = () => {
    if (activeListTag && activeListItems.length > 0) {
      blocks.push(`<${activeListTag}>${activeListItems.join('')}</${activeListTag}>`);
    }
    activeListTag = null;
    activeListItems = [];
  };

  for (const child of Array.from(body.children)) {
    const name = getLocalName(child);
    if (name === 'p') {
      const pPr = findFirstDirectChild(child, 'pPr');
      const pStyleEl = pPr ? findFirstDirectChild(pPr, 'pStyle') : undefined;
      const pStyle = pStyleEl ? getAttr(pStyleEl, 'val') : '';
      const numPr = pPr ? findFirstDirectChild(pPr, 'numPr') : undefined;
      const numIdEl = numPr ? findFirstDirectChild(numPr, 'numId') : undefined;
      const numId = numIdEl ? getAttr(numIdEl, 'val') : '';
      const innerHtml = parseRunsToHtml(child).trim();
      const plain = (child.textContent || '').trim();

      if (!innerHtml && !plain) {
        flushList();
        continue;
      }

      const hLevel = headingLevelFromStyle(pStyle);
      if (hLevel) {
        flushList();
        if (!inferredTitle && hLevel === 1 && plain) inferredTitle = plain;
        blocks.push(`<h${hLevel}>${innerHtml}</h${hLevel}>`);
        continue;
      }

      if (numPr && numId !== '0') {
        const listTag: 'ul' | 'ol' = /number|decimal|ordered/i.test(pStyle) ? 'ol' : 'ul';
        if (activeListTag && activeListTag !== listTag) {
          flushList();
        }
        activeListTag = listTag;
        activeListItems.push(`<li><p>${innerHtml}</p></li>`);
        continue;
      }

      flushList();
      if (/quote|cita/i.test(pStyle)) {
        blocks.push(`<blockquote><p>${innerHtml}</p></blockquote>`);
      } else {
        blocks.push(`<p>${innerHtml}</p>`);
      }
    } else if (name === 'tbl') {
      flushList();
      const tblHtml = parseTableElementToHtml(child);
      if (tblHtml) blocks.push(tblHtml);
    }
  }

  flushList();
  return {
    html: blocks.length > 0 ? blocks.join('\n') : '<p></p>',
    title: inferredTitle,
  };
}

export async function importDocxArrayBufferToHtml(
  buffer: ArrayBuffer
): Promise<{ html: string; title: string }> {
  const zip = await JSZip.loadAsync(buffer);
  const docFile = zip.file('word/document.xml');
  if (!docFile) {
    throw new Error('Ficheiro .docx inválido: word/document.xml não encontrado.');
  }
  const xml = await docFile.async('string');
  return parseDocxXmlToHtml(xml);
}
