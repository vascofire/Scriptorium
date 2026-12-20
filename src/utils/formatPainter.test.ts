import test from 'node:test';
import assert from 'node:assert/strict';
import {
  captureBlockAttrsSnapshot,
  captureMarkSnapshotsFromRawMarks,
  describeFormatSnapshot,
  findWordBoundsAtOffset,
  shouldApplyBlockAttrs,
} from './formatPainter';

test('captureMarkSnapshotsFromRawMarks retains style marks and excludes links', () => {
  const captured = captureMarkSnapshotsFromRawMarks([
    { type: { name: 'strong' } },
    { type: { name: 'em' } },
    { type: { name: 'strong' } }, // duplicate ignored
    { type: { name: 'link' }, attrs: { href: 'https://example.com' } },
    { type: { name: 'fontSize' }, attrs: { pt: 14 } },
    { type: { name: 'fontFamily' }, attrs: { family: 'Georgia' } },
    { type: { name: 'fontSize' }, attrs: { pt: 999 } }, // invalid ignored
  ]);

  assert.deepEqual(captured, [
    { name: 'strong' },
    { name: 'em' },
    { name: 'fontSize', attrs: { pt: 14 } },
    { name: 'fontFamily', attrs: { family: 'Georgia' } },
  ]);
});

test('captureBlockAttrsSnapshot preserves overrides and nulls for clean reset', () => {
  const snap = captureBlockAttrsSnapshot({
    textAlign: 'center',
    lineHeight: 1.5,
    spaceBeforePt: 12,
    spaceAfterPt: null,
    firstLineIndentCm: 1.25,
    leftIndentCm: undefined,
    rightIndentCm: 0.5,
    letterSpacingEm: -0.02,
  });

  assert.deepEqual(snap, {
    textAlign: 'center',
    lineHeight: 1.5,
    spaceBeforePt: 12,
    spaceAfterPt: null,
    firstLineIndentCm: 1.25,
    leftIndentCm: null,
    rightIndentCm: 0.5,
    letterSpacingEm: -0.02,
  });

  assert.deepEqual(captureBlockAttrsSnapshot(null), {});
});

test('shouldApplyBlockAttrs protects mid-paragraph phrase selections', () => {
  assert.equal(
    shouldApplyBlockAttrs({
      isCollapsed: false,
      selectionCoversFullBlock: false,
      crossesMultipleBlocks: false,
    }),
    false
  );
  assert.equal(
    shouldApplyBlockAttrs({
      isCollapsed: true,
      selectionCoversFullBlock: false,
      crossesMultipleBlocks: false,
    }),
    true
  );
  assert.equal(
    shouldApplyBlockAttrs({
      isCollapsed: false,
      selectionCoversFullBlock: true,
      crossesMultipleBlocks: false,
    }),
    true
  );
  assert.equal(
    shouldApplyBlockAttrs({
      isCollapsed: false,
      selectionCoversFullBlock: false,
      crossesMultipleBlocks: true,
    }),
    true
  );
});

test('findWordBoundsAtOffset supports Portuguese accented and hyphenated words', () => {
  const text = 'As metrópoles socio-espaciais crescem depressa.';
  const acc = findWordBoundsAtOffset(text, 7);
  assert.deepEqual(acc, { start: 3, end: 13 });
  assert.equal(text.slice(acc!.start, acc!.end), 'metrópoles');

  const hyp = findWordBoundsAtOffset(text, 19);
  assert.deepEqual(hyp, { start: 14, end: 29 });
  assert.equal(text.slice(hyp!.start, hyp!.end), 'socio-espaciais');

  const edgePunct = findWordBoundsAtOffset('  --ação--  ', 5);
  assert.deepEqual(edgePunct, { start: 4, end: 8 });

  assert.deepEqual(findWordBoundsAtOffset(text, 2), { start: 0, end: 2 });
  assert.equal(findWordBoundsAtOffset('   ,   ', 3), null);
  assert.equal(findWordBoundsAtOffset('', 0), null);
});

test('describeFormatSnapshot renders concise localized summaries', () => {
  const summaryPt = describeFormatSnapshot(
    {
      marks: [
        { name: 'strong' },
        { name: 'highlight' },
        { name: 'fontSize', attrs: { pt: 14 } },
      ],
      blockAttrs: { textAlign: 'center' },
    },
    'pt'
  );
  assert.equal(summaryPt, 'Negrito, Realce, 14 pt, Centrado');

  const plainEn = describeFormatSnapshot({ marks: [], blockAttrs: {} }, 'en');
  assert.equal(plainEn, 'plain style');
});
