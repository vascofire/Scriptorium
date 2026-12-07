import assert from 'node:assert/strict';
import test from 'node:test';
import {
  clampZoom,
  cycleCaseTransform,
  DEFAULT_ZOOM,
  estimatePageCount,
  MAX_ZOOM,
  MIN_ZOOM,
  stepZoom,
} from './editorZoom';

test('clampZoom bounds values between 50% and 200%', () => {
  assert.equal(clampZoom(10), MIN_ZOOM);
  assert.equal(clampZoom(350), MAX_ZOOM);
  assert.equal(clampZoom(Number.NaN), DEFAULT_ZOOM);
  assert.equal(clampZoom(124.6), 125);
});

test('stepZoom increments and decrements safely within range', () => {
  assert.equal(stepZoom(100, 10), 110);
  assert.equal(stepZoom(100, -10), 90);
  assert.equal(stepZoom(50, -10), 50);
  assert.equal(stepZoom(200, 10), 200);
});

test('cycleCaseTransform cycles mixed -> UPPER -> lower -> Title Case with pt-PT connectors', () => {
  const s1 = cycleCaseTransform('análise da escrita académica');
  // Input is all lowercase -> goes straight to Title Case
  assert.equal(s1, 'Análise da Escrita Académica');

  // Mixed case -> UPPERCASE
  const s2 = cycleCaseTransform(s1);
  assert.equal(s2, 'ANÁLISE DA ESCRITA ACADÉMICA');

  // UPPERCASE -> lowercase
  const s3 = cycleCaseTransform(s2);
  assert.equal(s3, 'análise da escrita académica');
});

test('estimatePageCount respects word count and explicit page breaks', () => {
  assert.equal(estimatePageCount(0, 0), 1);
  assert.equal(estimatePageCount(620, 0), 3);
  assert.equal(estimatePageCount(100, 3), 4);
});
