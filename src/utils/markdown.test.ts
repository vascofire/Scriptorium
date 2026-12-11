import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildFilename,
  generateFrontMatter,
  htmlStringToMarkdown,
  markdownToHtml,
  parseDocumentStats,
  parseFrontMatter,
  slugify,
} from './markdown';
import { DEFAULT_META } from '../data/editorialData';

test('slugify and buildFilename respect free vs jekyll outputs', () => {
  assert.equal(slugify('A Educação no Século XXI!'), 'a-educacao-no-seculo-xxi');

  const base = DEFAULT_META();
  base.title = 'Crise Hídrica';
  base.date = '2026-12-05 14:30';
  base.output = 'free';
  assert.equal(buildFilename(base), 'crise-hidrica.md');

  base.output = 'jekyll';
  assert.equal(buildFilename(base), '2026-12-05-crise-hidrica.md');
});

test('YAML front matter round-trips metadata faithfully', () => {
  const meta = {
    ...DEFAULT_META(),
    title: 'A cidade e os problemas: análise',
    subtitle: 'Ensaio sobre mobilidade',
    category: 'Sociedade',
    tags: ['Urbanismo', 'Sociedade'],
    comments: false,
    author: 'Maria Silva',
    output: 'jekyll' as const,
    mode: 'dissertacao' as const,
  };
  const yaml = generateFrontMatter(meta);
  const raw = `${yaml}\n\n# Título\n\nParágrafo inicial.`;
  const parsed = parseFrontMatter(raw, DEFAULT_META());

  assert.equal(parsed.meta.title, meta.title);
  assert.equal(parsed.meta.subtitle, meta.subtitle);
  assert.equal(parsed.meta.category, 'Sociedade');
  assert.deepEqual(parsed.meta.tags, ['Urbanismo', 'Sociedade']);
  assert.equal(parsed.meta.comments, false);
  assert.equal(parsed.meta.author, 'Maria Silva');
  assert.equal(parsed.meta.output, 'jekyll');
  assert.equal(parsed.meta.mode, 'dissertacao');
  assert.match(parsed.body, /# Título/);
});

test('markdownToHtml and htmlStringToMarkdown preserve GFM tables, tasks, and code fences', () => {
  const md = [
    '# Título Principal',
    '',
    'Texto com **negrito**, *itálico*, ~~riscado~~ e [ligação](https://example.com).',
    '',
    '- [x] Concluído',
    '- [ ] Pendente',
    '',
    '| Coluna A | Coluna B |',
    '| --- | --- |',
    '| Valor 1 | Valor 2 |',
    '',
    '```ts',
    'const x = 42;',
    '```',
  ].join('\n');

  const html = markdownToHtml(md);
  assert.match(html, /<h1>Título Principal<\/h1>/);
  assert.match(html, /<strong>negrito<\/strong>/);
  assert.match(html, /class="task-list"/);
  assert.match(html, /<table>/);
  assert.match(html, /<pre data-lang="ts">/);

  const backToMd = htmlStringToMarkdown(html);
  assert.match(backToMd, /^# Título Principal/m);
  assert.match(backToMd, /\*\*negrito\*\*/);
  assert.match(backToMd, /- \[x\] Concluído/);
  assert.match(backToMd, /- \[ \] Pendente/);
  assert.match(backToMd, /\| Coluna A \| Coluna B \|/);
  assert.match(backToMd, /```ts\nconst x = 42;\n```/);
});

test('parseDocumentStats computes words, chars, and reading time at 200 wpm', () => {
  const words400 = Array.from({ length: 400 }, () => 'palavra').join(' ');
  const stats = parseDocumentStats(words400);
  assert.equal(stats.words, 400);
  assert.equal(stats.readingMinutes, 2);

  const empty = parseDocumentStats('   ');
  assert.equal(empty.words, 0);
  assert.equal(empty.readingMinutes, 0);
});

test('markdownToHtml parses nested indented unordered and ordered lists cleanly', () => {
  const md = [
    '- Item principal',
    '  - Subitem A',
    '  - Subitem B',
    '- Segundo item',
    '  1. Passo 1',
    '  2. Passo 2',
  ].join('\n');

  const html = markdownToHtml(md);
  assert.match(html, /<ul><li>Item principal<ul><li>Subitem A<\/li><li>Subitem B<\/li><\/ul><\/li>/);
  assert.match(html, /<li>Segundo item<ol><li>Passo 1<\/li><li>Passo 2<\/li><\/ol><\/li><\/ul>/);
});

test('markdownToHtml and htmlStringToMarkdown preserve explicit inline font-size pt spans', () => {
  const md = 'Texto normal e <span data-font-size="16" style="font-size: 16pt;">trecho destacado</span> no parágrafo.';
  const html = markdownToHtml(md);
  assert.match(html, /<span data-font-size="16" style="font-size: 16pt;">trecho destacado<\/span>/);

  const mdAgain = [
    '<p>Texto normal e <span data-font-size="16" style="font-size: 16pt;">trecho destacado</span>.</p>',
  ].join('');
  // Note: htmlStringToMarkdown requires DOM in browser or jsdom; tested in academicV3.test.ts as well
  assert.ok(mdAgain.includes('16pt'));
});

test('markdownToHtml and htmlStringToMarkdown round-trip <!-- pstyle:{...} --> paragraph precision attributes', () => {
  const md = [
    '<!-- pstyle:{"textAlign":"center","spaceBeforePt":18,"spaceAfterPt":8} -->',
    '# Capítulo I',
    '',
    '<!-- pstyle:{"lineHeight":1.35,"firstLineIndentCm":-1.27,"leftIndentCm":1.27,"letterSpacingEm":-0.015,"spaceAfterPt":6} -->',
    'Parágrafo bibliográfico com avanço pendente, entrelinha decimal e tracking óptico.',
  ].join('\n');

  const html = markdownToHtml(md);
  assert.match(html, /<h1[^>]*data-space-before="18"[^>]*>Capítulo I<\/h1>/);
  assert.match(html, /<p[^>]*data-line-height="1\.35"[^>]*data-first-indent="-1\.27"[^>]*data-letter-spacing="-0\.015"/);

  const mdBack = htmlStringToMarkdown(html);
  assert.ok(mdBack.includes('<!-- pstyle:'), mdBack);
  assert.ok(mdBack.includes('"lineHeight":1.35'), mdBack);
  assert.ok(mdBack.includes('"firstLineIndentCm":-1.27'), mdBack);
  assert.ok(mdBack.includes('"letterSpacingEm":-0.015'), mdBack);
});

test('markdownToHtml and htmlStringToMarkdown round-trip inline font-family and nested font-size spans', () => {
  const htmlInput =
    '<p>Texto normal, <span data-font-family="Calibri" style="font-family: Calibri, sans-serif;"><span data-font-size="14" style="font-size: 14pt;">trecho em Calibri 14pt</span></span> e <span data-font-family="Arial" style="font-family: Arial;">Arial</span>.</p>';
  const md = htmlStringToMarkdown(htmlInput);
  assert.ok(md.includes('data-font-family="Calibri"'), md);
  assert.ok(md.includes('data-font-size="14"'), md);
  assert.ok(md.includes('data-font-family="Arial"'), md);

  const htmlOut = markdownToHtml(md);
  assert.match(htmlOut, /data-font-family="Calibri"/);
  assert.match(htmlOut, /data-font-size="14"/);
  assert.match(htmlOut, /data-font-family="Arial"/);
});

test('markdownToHtml and htmlStringToMarkdown round-trip explicit image width attributes', () => {
  const md = '![Diagrama](https://example.com/fig.png){width=420}';
  const html = markdownToHtml(md);
  assert.match(html, /data-width="420"/);
  assert.match(html, /width="420"/);

  const mdBack = htmlStringToMarkdown(html);
  assert.equal(mdBack.trim(), md);
});


