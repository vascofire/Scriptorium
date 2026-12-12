import assert from 'node:assert/strict';
import test from 'node:test';
import type { ChartCustomTextItem, CustomArrowItem } from '../types/editor';
import {
  createDefaultChartSpec,
  extractCustomArrowOverlayPositions,
  extractCustomTextOverlayPositions,
  renderChartSpecToSvg,
} from './chartSvg';
import {
  buildCompositeEquationSvg,
  renderCustomArrowItemsSvg,
  resolveCustomArrowOverlayAppearance,
  resolveCustomTextOverlayAppearance,
  type AnnotationRenderStyle,
} from './customAnnotations';
import { parseSvgAspectAndWidth, renderAnnotatedEquationSvg } from './mathSvg';

const baseStyle: AnnotationRenderStyle = {
  isGray: false,
  inkColor: '#0F172A',
  bgColor: '#FFFFFF',
  fontCss: "'Plus Jakarta Sans', sans-serif",
  fs: (px) => px,
};

test('renderCustomArrowItemsSvg renders straight and curved quadratic Bezier paths', () => {
  const arrows: CustomArrowItem[] = [
    {
      id: 'arr-straight',
      xPct: 25,
      yPct: 40,
      lengthPx: 80,
      rotation: 0,
      curvature: 0,
      lineStyle: 'solid',
      strokeWidth: 2,
      color: '#1D4ED8',
      headStyle: 'triangle',
      tailStyle: 'none',
    },
    {
      id: 'arr-curved',
      xPct: 70,
      yPct: 60,
      lengthPx: 110,
      rotation: -35,
      curvature: -28,
      lineStyle: 'dashed',
      strokeWidth: 3,
      color: '#BE123C',
      headStyle: 'stealth',
      tailStyle: 'dot',
      headSize: 1.4,
      opacity: 0.85,
    },
  ];

  const out = renderCustomArrowItemsSvg(
    arrows,
    { x: 20, y: 20, w: 600, h: 300 },
    baseStyle
  );

  // Straight arrow uses L command and filled triangle polygon
  assert.match(out, /data-custom-arrow-id="arr-straight"/);
  assert.match(out, /<path d="M -40\.00 0\.00 L [\d.]+ 0\.00"/);
  assert.match(out, /<polygon transform="translate\(40\.00, 0\.00\)/);

  // Curved dashed arrow uses Q command, dashed array, stealth polygon head, dot circle tail, rotation & opacity
  assert.match(out, /data-custom-arrow-id="arr-curved"/);
  assert.match(out, /Q 0 -56\.00/);
  assert.match(out, /stroke-dasharray="/);
  assert.match(out, /<circle /);
  assert.match(out, /rotate\(-35\.0\)/);
  assert.match(out, /opacity="0\.85"/);
});

test('renderCustomArrowItemsSvg supports dotted, open, diamond, bar, and grayscale print overrides', () => {
  const arrows: CustomArrowItem[] = [
    {
      id: 'arr-fancy',
      xPct: 50,
      yPct: 50,
      lengthPx: 100,
      rotation: 45,
      curvature: 22,
      lineStyle: 'dotted',
      strokeWidth: 2.5,
      color: '#0F766E',
      headStyle: 'diamond',
      tailStyle: 'bar',
    },
    {
      id: 'arr-open',
      xPct: 30,
      yPct: 75,
      lengthPx: 60,
      rotation: 90,
      curvature: 0,
      lineStyle: 'solid',
      strokeWidth: 2,
      color: '#7C3AED',
      headStyle: 'open',
      tailStyle: 'open',
    },
  ];

  const out = renderCustomArrowItemsSvg(
    arrows,
    { x: 0, y: 0, w: 400, h: 200 },
    { ...baseStyle, isGray: true, inkColor: '#111827' }
  );

  assert.match(out, /stroke-linecap="round"/);
  assert.match(out, /stroke-dasharray="/);
  assert.match(out, /<line /); // bar tail
  assert.match(out, /#111827/);
  assert.doesNotMatch(out, /#0F766E/);
  assert.doesNotMatch(out, /#7C3AED/);
});

test('renderChartSpecToSvg renders customArrows & customTexts across chart kinds and zoom/pan', () => {
  const arrow: CustomArrowItem = {
    id: 'arr-chart-1',
    xPct: 55,
    yPct: 35,
    lengthPx: 95,
    rotation: 120,
    curvature: 24,
    lineStyle: 'dashed',
    strokeWidth: 2.2,
    color: '#B45309',
    headStyle: 'triangle',
    tailStyle: 'none',
  };
  const txt: ChartCustomTextItem = {
    id: 'txt-chart-1',
    text: 'Ponto de inversão',
    xPct: 60,
    yPct: 22,
    rotation: -8,
    fontSize: 13,
    color: '#0F172A',
  };

  for (const kind of ['cartesian', 'pie', 'sets', 'fractions'] as const) {
    const spec = {
      ...createDefaultChartSpec(kind),
      customArrows: [arrow],
      customTexts: [txt],
      chartZoom: 1.5,
      chartPanX: 12,
      chartPanY: -8,
    };
    const { svg } = renderChartSpecToSvg(spec);
    assert.ok(svg.includes('data-custom-arrow-id="arr-chart-1"'), `${kind} missing arrow`);
    assert.ok(svg.includes('data-custom-text-id="txt-chart-1"'), `${kind} missing text`);
    assert.ok(svg.includes('Ponto de inversão'), `${kind} missing text content`);

    const parsedArrows = extractCustomArrowOverlayPositions(svg);
    assert.equal(parsedArrows.items.length, 1);
    assert.equal(parsedArrows.items[0].id, 'arr-chart-1');
    assert.equal(parsedArrows.items[0].len, 95);
    assert.equal(parsedArrows.items[0].rot, 120);

    const parsedTexts = extractCustomTextOverlayPositions(svg);
    assert.equal(parsedTexts.items.length, 1);
    assert.equal(parsedTexts.items[0].id, 'txt-chart-1');
  }
});

test('renderAnnotatedEquationSvg preserves bare MathJax SVG when unannotated and builds composite canvas when annotated', () => {
  const plain = renderAnnotatedEquationSvg({
    latex: 'E = mc^2',
    displayMode: true,
    fractionSize: 'reduced',
    customTexts: [],
    customArrows: [],
    label: '(1)',
  });
  assert.ok(plain.svg.includes('<svg'));
  assert.doesNotMatch(plain.svg, /data-custom-arrow-id/);
  assert.doesNotMatch(plain.svg, /data-custom-text-id/);

  const annotated = renderAnnotatedEquationSvg({
    latex: '\\frac{a + b}{c}',
    displayMode: true,
    fractionSize: 'normal',
    label: '(2)',
    customTexts: [
      {
        id: 'eq-t1',
        text: 'Numerador',
        xPct: 48,
        yPct: 18,
        rotation: 0,
        fontSize: 13,
        color: '#1D4ED8',
      },
    ],
    customArrows: [
      {
        id: 'eq-a1',
        xPct: 50,
        yPct: 30,
        lengthPx: 54,
        rotation: 90,
        curvature: -16,
        lineStyle: 'solid',
        strokeWidth: 2,
        color: '#1D4ED8',
        headStyle: 'stealth',
        tailStyle: 'none',
      },
    ],
  });

  assert.match(annotated.svg, /data-custom-text-id="eq-t1"/);
  assert.match(annotated.svg, /Numerador/);
  assert.match(annotated.svg, /data-custom-arrow-id="eq-a1"/);
  assert.match(annotated.svg, />\(2\)<\/text>/);

  const dims = parseSvgAspectAndWidth(annotated.svg, 640);
  assert.ok(dims.width >= 480);
  assert.ok(dims.height >= 190);

  const aMetrics = extractCustomArrowOverlayPositions(annotated.svg);
  assert.equal(aMetrics.items.length, 1);
  assert.equal(aMetrics.items[0].id, 'eq-a1');
  assert.equal(aMetrics.items[0].rot, 90);

  const tMetrics = extractCustomTextOverlayPositions(annotated.svg);
  assert.equal(tMetrics.items.length, 1);
  assert.equal(tMetrics.items[0].id, 'eq-t1');
});

test('buildCompositeEquationSvg supports forceCompositeCanvas with empty annotations for PNG padding', () => {
  const sampleMath =
    '<svg xmlns="http://www.w3.org/2000/svg" width="10ex" height="3ex" viewBox="0 -700 4000 1200"><g><path d="M0 0 L10 10"/></g></svg>';
  const res = buildCompositeEquationSvg(sampleMath, {
    label: '(3)',
    backgroundColor: '#FFFFFF',
  });
  assert.ok(res.width >= 480);
  assert.ok(res.height >= 190);
  assert.match(res.svg, /fill="#FFFFFF"/);
  assert.match(res.svg, />\(3\)<\/text>/);
  assert.match(res.svg, /<path d="M0 0 L10 10"\/>/);
});

test('resolveCustomTextOverlayAppearance controls visibility of the rotation handle point', () => {
  assert.equal(resolveCustomTextOverlayAppearance({}).showPoint, true);
  assert.equal(resolveCustomTextOverlayAppearance({ hidePoint: false }).showPoint, true);
  assert.equal(resolveCustomTextOverlayAppearance({ hidePoint: true }).showPoint, false);
});

test('resolveCustomArrowOverlayAppearance controls arrow handle point, box hiding, and box/outline opacity', () => {
  const defaultSel = resolveCustomArrowOverlayAppearance({}, true);
  assert.equal(defaultSel.showPoint, true);
  assert.equal(defaultSel.showBox, true);
  assert.equal(defaultSel.boxOpacity, 1);
  assert.equal(defaultSel.boxInlineStyle.borderStyle, 'dashed');
  assert.equal(defaultSel.boxInlineStyle.borderColor, 'rgba(5, 150, 105, 1.00)');

  const semiSel = resolveCustomArrowOverlayAppearance(
    { hidePoint: true, boxOpacity: 0.35 },
    true
  );
  assert.equal(semiSel.showPoint, false);
  assert.equal(semiSel.showBox, true);
  assert.equal(semiSel.boxOpacity, 0.35);
  assert.equal(semiSel.boxInlineStyle.borderStyle, 'dashed');
  assert.equal(semiSel.boxInlineStyle.borderColor, 'rgba(5, 150, 105, 0.35)');
  assert.equal(semiSel.boxInlineStyle.backgroundColor, 'rgba(16, 185, 129, 0.028)');

  const hiddenBox = resolveCustomArrowOverlayAppearance({ hideBox: true, boxOpacity: 0.8 }, true);
  assert.equal(hiddenBox.showBox, false);
  assert.equal(hiddenBox.boxOpacity, 0);
  assert.equal(hiddenBox.allowHoverOutline, false);
  assert.equal(hiddenBox.boxInlineStyle.borderStyle, 'none');
  assert.equal(hiddenBox.boxInlineStyle.backgroundColor, 'transparent');

  const zeroOpacity = resolveCustomArrowOverlayAppearance({ boxOpacity: 0 }, false);
  assert.equal(zeroOpacity.showBox, false);
  assert.equal(zeroOpacity.allowHoverOutline, false);
});

