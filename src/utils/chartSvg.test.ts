import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyChartViewportZoomCrop,
  computeNumberLineIntervalOperation,
  computeSetRegionsAndResult,
  createDefaultChartSpec,
  extractCustomTextOverlayPositions,
  formatIntervalNotation,
  parseTabularCsvToChartData,
  renderChartSpecToSvg,
} from './chartSvg';
import {
  analyzeVennFunctionRelation,
  computeFractionOperation,
  resolveRectGrid,
} from './mathDiagrams';

test('pie chart renders complete slices, percentages and converts smoothly to donut', () => {
  const spec = createDefaultChartSpec('pie');
  const pieOut = renderChartSpecToSvg(spec);
  assert.equal(pieOut.errors.length, 0);
  assert.match(pieOut.svg, /<svg/);
  assert.match(pieOut.svg, /<path /);
  assert.match(pieOut.svg, /Ensino Superior/);
  assert.match(pieOut.svg, />Investigação Aplicada</);
  assert.match(pieOut.svg, />Extensão Comunitária</);
  assert.match(pieOut.svg, /42\.0%/);

  // Convert to Donut with center text & inside labels
  const donutOut = renderChartSpecToSvg({
    ...spec,
    donutInnerRatio: 0.56,
    donutCenterTitle: '100%',
    donutCenterSubtitle: 'Total',
    pieLabelPosition: 'inside',
    pieLabelMode: 'percent',
  });
  assert.equal(donutOut.errors.length, 0);
  assert.match(donutOut.svg, /100%/);
  assert.match(donutOut.svg, /Total/);
  // Donut ring path uses inner arc command (two A commands per slice)
  const firstPath = donutOut.svg.match(/<path d="([^"]+)"/)?.[1] || '';
  const arcCount = (firstPath.match(/\bA\s/g) || []).length;
  assert.equal(arcCount, 2);
});

test('single-slice 100% pie and donut render valid non-degenerate SVG geometry', () => {
  const base = createDefaultChartSpec('pie');
  const singlePie = renderChartSpecToSvg({
    ...base,
    pieSlices: [{ id: 'only', label: 'Única', value: 100, color: '#1D4ED8' }],
    donutInnerRatio: 0,
  });
  assert.equal(singlePie.errors.length, 0);
  assert.match(singlePie.svg, /<circle /);

  const singleDonut = renderChartSpecToSvg({
    ...base,
    pieSlices: [{ id: 'only', label: 'Única', value: 100, color: '#1D4ED8' }],
    donutInnerRatio: 0.5,
  });
  assert.equal(singleDonut.errors.length, 0);
  assert.match(singleDonut.svg, /fill-rule="evenodd"/);
});

test('bar chart supports horizontal orientation, stacked mode and custom suffixes', () => {
  const base = createDefaultChartSpec('bar');
  const out = renderChartSpecToSvg({
    ...base,
    barOrientation: 'horizontal',
    barStacked: true,
    barRadius: 6,
    valueSuffix: '%',
    colorPaletteId: 'okabe-ito',
    fontFamily: 'sans',
    legendPosition: 'bottom',
  });
  assert.equal(out.errors.length, 0);
  assert.match(out.svg, /Plus Jakarta Sans/);
  assert.match(out.svg, /%/);
  assert.match(out.svg, /rx="3"/);
});

test('line chart supports smooth cubic curves, area fills and independent per-series stroke widths', () => {
  const lineSpec = createDefaultChartSpec('line');
  const lineOut = renderChartSpecToSvg({
    ...lineSpec,
    lineSmooth: true,
    lineAreaFill: true,
    linePointShape: 'diamond',
    gridStyle: 'dashed',
    dataSeries: [
      { ...lineSpec.dataSeries![0], strokeWidth: 4.5 },
      { ...lineSpec.dataSeries![1], strokeWidth: 1.5 },
    ],
  });
  assert.equal(lineOut.errors.length, 0);
  assert.match(lineOut.svg, /C\s[\d.]+/); // Bezier curve command
  assert.match(lineOut.svg, /fill-opacity="0\.14"/);
  assert.match(lineOut.svg, /stroke-dasharray="5 4"/);
  assert.match(lineOut.svg, /stroke-width="4\.5"/);
  assert.match(lineOut.svg, /stroke-width="1\.5"/);

  const scatterSpec = createDefaultChartSpec('scatter');
  const scatterOut = renderChartSpecToSvg({
    ...scatterSpec,
    scatterPointShape: 'triangle',
    scatterShowRegressionEq: true,
  });
  assert.equal(scatterOut.errors.length, 0);
  assert.match(scatterOut.svg, /R² =/);
  assert.match(scatterOut.svg, /<polygon /);
});

test('parseTabularCsvToChartData parses pie slices with decimal commas cleanly', () => {
  const csv = `Setor;Percentagem
Educação;45,5
Saúde;34,5
Cultura;20`;
  const parsed = parseTabularCsvToChartData(csv, 'pie');
  assert.equal(parsed.pieSlices?.length, 3);
  assert.equal(parsed.pieSlices?.[0].label, 'Educação');
  assert.equal(parsed.pieSlices?.[0].value, 45.5);
});

test('formatIntervalNotation formats Portuguese (default) and Brazilian intervals including infinite bounds', () => {
  assert.equal(
    formatIntervalNotation({ from: 2, to: 5, leftInclusive: true, rightInclusive: false }, 'pt'),
    '[2, 5['
  );
  assert.equal(
    formatIntervalNotation({ from: 2, to: 5, leftInclusive: true, rightInclusive: false }, 'br'),
    '[2, 5)'
  );
  assert.equal(
    formatIntervalNotation({ from: -1, to: 3, leftInclusive: false, rightInclusive: true }, 'pt'),
    ']-1, 3]'
  );
  assert.equal(
    formatIntervalNotation({ from: -1, to: 3, leftInclusive: false, rightInclusive: true }, 'br'),
    '(-1, 3]'
  );
  assert.equal(
    formatIntervalNotation({ from: 0, to: 2, leftInclusive: false, rightInclusive: true, leftRay: true }, 'pt'),
    ']-∞, 2]'
  );
  assert.equal(
    formatIntervalNotation({ from: 0, to: 2, leftInclusive: false, rightInclusive: true, leftRay: true }, 'br'),
    '(-∞, 2]'
  );
  assert.equal(
    formatIntervalNotation({ from: 1, to: 4, leftInclusive: true, rightInclusive: false, rightRay: true }, 'pt'),
    '[1, +∞['
  );
  assert.equal(
    formatIntervalNotation({ from: 1, to: 4, leftInclusive: true, rightInclusive: false, rightRay: true }, 'br'),
    '[1, +∞)'
  );
  assert.equal(
    formatIntervalNotation({ from: 0, to: 0, leftInclusive: false, rightInclusive: false, leftRay: true, rightRay: true }, 'pt'),
    ']-∞, +∞['
  );
  assert.equal(
    formatIntervalNotation({ from: 0, to: 0, leftInclusive: false, rightInclusive: false, leftRay: true, rightRay: true }, 'br'),
    '(-∞, +∞)'
  );
});

test('number-line chart defaults to Portuguese notation, renders bilateral infinite rays, set hatching and stacked fraction markers', () => {
  const spec = createDefaultChartSpec('number-line');
  assert.equal(spec.intervalNotation, 'pt');

  const ptOut = renderChartSpecToSvg({
    ...spec,
    numberLineIntervals: [
      {
        id: 'iv-all',
        from: -2,
        to: 3,
        leftInclusive: false,
        rightInclusive: false,
        leftRay: true,
        rightRay: true,
        autoLabel: true,
        color: '#1D4ED8',
        label: '',
      },
    ],
  });
  assert.equal(ptOut.errors.length, 0);
  assert.match(ptOut.svg, /\]-∞, \+∞\[/);
  assert.match(ptOut.svg, /ivArrowL/);
  assert.match(ptOut.svg, /ivArrowR/);

  const brOut = renderChartSpecToSvg({
    ...spec,
    intervalNotation: 'br',
    rulerShowUnits: true,
    rulerShowHalves: true,
    rulerShowTenths: true,
    numberLineIntervalElevation: 34,
    numberLineIntervalStrokeWidth: 5,
    numberLineDropStrokeWidth: 2,
    numberLineDropStyle: 'solid',
    numberLineSetOp: 'intersection',
    numberLineIntervals: [
      {
        id: 'iv-a',
        from: -1,
        to: 3,
        leftInclusive: false,
        rightInclusive: true,
        autoLabel: true,
        color: '#1D4ED8',
        label: '',
      },
      {
        id: 'iv-b',
        from: 1,
        to: 4,
        leftInclusive: true,
        rightInclusive: false,
        autoLabel: true,
        color: '#B45309',
        label: '',
      },
    ],
    numberLineMarkers: [
      {
        id: 'mk-frac',
        value: 0.75,
        label: '',
        kind: 'closed-dot',
        color: '#0F766E',
        displayMode: 'fraction',
        fractionNum: 3,
        fractionDen: 4,
        position: 'above',
      },
    ],
  });
  assert.equal(brOut.errors.length, 0);
  assert.match(brOut.svg, /\[1, 4\)/);
  assert.match(brOut.svg, /A ∩ B = \[1, 3\]/);
  assert.match(brOut.svg, /url\(#nlHatch-/);
  assert.match(brOut.svg, /stroke-width="5"/);
  assert.match(brOut.svg, />3<\/text>/);
  assert.match(brOut.svg, />4<\/text>/);
});

test('computeNumberLineIntervalOperation handles union, difference and symmetric difference accurately', () => {
  const intervals = [
    {
      id: 'a',
      from: -2,
      to: 3,
      leftInclusive: true,
      rightInclusive: false,
      color: '#1D4ED8',
      label: '',
    },
    {
      id: 'b',
      from: 1,
      to: 5,
      leftInclusive: false,
      rightInclusive: true,
      color: '#B45309',
      label: '',
    },
  ];
  const unionRes = computeNumberLineIntervalOperation(intervals, 'union', 'pt');
  assert.equal(unionRes.formula, 'A ∪ B = [-2, 5]');

  const diffRes = computeNumberLineIntervalOperation(intervals, 'diff-ab', 'pt');
  assert.equal(diffRes.formula, 'A \\ B = [-2, 1]');

  const symRes = computeNumberLineIntervalOperation(intervals, 'sym-diff', 'pt');
  assert.equal(symRes.formula, 'A △ B = [-2, 1] ∪ [3, 5]');
});

test('applyChartViewportZoomCrop crops viewBox and covers background rect accurately', () => {
  const sampleSvg =
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 400" width="640" height="400">\n<rect x="0" y="0" width="640" height="400" fill="#FFFFFF"/>\n</svg>';
  const cropped = applyChartViewportZoomCrop(sampleSvg, {
    chartZoom: 2,
    chartPanX: 40,
    chartPanY: -20,
  });
  assert.match(cropped, /viewBox="200\.0 80\.0 320\.0 200\.0"/);
  assert.match(cropped, /<rect x="188\.0" y="68\.0" width="344\.0" height="224\.0" fill="#FFFFFF"\/>/);
});

test('cartesian chart supports 1:1 aspect ratio, 3-tier ruler ticks, auto point coords with halo and nudge offsets', () => {
  const base = createDefaultChartSpec('cartesian');
  const out = renderChartSpecToSvg({
    ...base,
    cartesianAspectMode: '1:1',
    axisThickness: 2.2,
    tickThickness: 1.4,
    rulerShowUnits: true,
    rulerShowHalves: true,
    rulerShowTenths: true,
    points: [
      {
        id: 'p1',
        x: -1,
        y: 2,
        label: 'A',
        showCoords: true,
        labelDx: -14,
        labelDy: 16,
        filled: true,
        color: '#0F172A',
      },
    ],
  });
  assert.equal(out.errors.length, 0);
  assert.match(out.svg, /A\(-1, 2\)/);
  assert.match(out.svg, /paint-order="stroke"/);
  assert.match(out.svg, /stroke-width="2\.2"/);
  assert.match(out.svg, /stroke-width="1\.4"/);
});

test('fractions diagram enforces rectangular strip division (1/4 != 2x2) and renders operations', () => {
  assert.deepEqual(resolveRectGrid(4, 'grid', 'rectangle'), { cols: 4, rows: 1 });
  assert.deepEqual(resolveRectGrid(4, 'horizontal', 'rectangle'), { cols: 1, rows: 4 });
  assert.deepEqual(resolveRectGrid(4, 'grid', 'square'), { cols: 2, rows: 2 });

  const addRes = computeFractionOperation(1, 2, 1, 3, 'add');
  assert.equal(addRes.commonDen, 6);
  assert.equal(addRes.simpNum, 5);
  assert.equal(addRes.simpDen, 6);

  const mulRes = computeFractionOperation(2, 3, 3, 4, 'multiply');
  assert.equal(mulRes.rawNum, 6);
  assert.equal(mulRes.rawDen, 12);
  assert.equal(mulRes.simpNum, 1);
  assert.equal(mulRes.simpDen, 2);

  const improper = createDefaultChartSpec('fractions');
  const circleOut = renderChartSpecToSvg(improper); // default 7/4 circle
  assert.equal(circleOut.errors.length, 0);
  assert.match(circleOut.svg, /Fração imprópria/);
  assert.match(circleOut.svg, /4\/4 = 1/);
  assert.match(circleOut.svg, /3\/4/);

  const rectAddOut = renderChartSpecToSvg({
    ...improper,
    fractionMode: 'add',
    fractionNumerator: 1,
    fractionDenominator: 4,
    fractionNumerator2: 1,
    fractionDenominator2: 2,
    fractionShape: 'rectangle',
  });
  assert.equal(rectAddOut.errors.length, 0);
  assert.match(rectAddOut.svg, /Operação: 1\/4 \+ 1\/2 = 3\/4/);
  assert.match(rectAddOut.svg, /<rect /);

  const properSquare = renderChartSpecToSvg({
    ...improper,
    fractionMode: 'compare',
    fractionNumerator: 3,
    fractionDenominator: 4,
    fractionShape: 'square',
    fractionCompareEnabled: true,
    fractionNumerator2: 6,
    fractionDenominator2: 3,
  });
  assert.equal(properSquare.errors.length, 0);
  assert.match(properSquare.svg, /Fração própria/);
  assert.match(properSquare.svg, /Fração aparente/);
  assert.match(properSquare.svg, /Comparação: 3\/4 &lt; 6\/3/);
});

test('sets Venn diagram computes regions, offsets/spacing and renders arrow function diagrams accurately', () => {
  const spec = createDefaultChartSpec('sets'); // A={1,2,3,4}, B={3,4,5,6}, U={1..8}, intersection
  const analysis = computeSetRegionsAndResult(spec);
  assert.deepEqual(analysis.regions.AB, ['3', '4']);
  assert.deepEqual(analysis.regions.A, ['1', '2']);
  assert.deepEqual(analysis.regions.B, ['5', '6']);
  assert.deepEqual(analysis.regions.U, ['9', '10']);
  assert.equal(analysis.formulaText, 'A ∩ B = { 3, 4 }');

  const svgOut = renderChartSpecToSvg({
    ...spec,
    setsOffsetX: 25,
    setsCircleSpread: 1.25,
    setsElementSpacing: 1.35,
  });
  assert.equal(svgOut.errors.length, 0);
  assert.match(svgOut.svg, /<pattern id="hatch-/);
  assert.match(svgOut.svg, /<mask id="mask-/);
  assert.match(svgOut.svg, /A ∩ B = \{ 3, 4 \}/);

  const diffOut = renderChartSpecToSvg({ ...spec, setsOperation: 'diff-ab' });
  assert.match(diffOut.svg, /A \\ B = \{ 1, 2 \}/);

  const disjointOut = renderChartSpecToSvg({ ...spec, setsOperation: 'disjoint' });
  assert.match(disjointOut.svg, /A ∩ B = ∅/);

  const threeSetSpec = {
    ...spec,
    setsCount: 3 as const,
    setsOperation: 'intersection' as const,
    setsElementsC: '2, 4, 6, 9',
  };
  const threeAnalysis = computeSetRegionsAndResult(threeSetSpec);
  assert.deepEqual(threeAnalysis.regions.ABC, ['4']);
  const threeOut = renderChartSpecToSvg(threeSetSpec);
  assert.equal(threeOut.errors.length, 0);
  assert.match(threeOut.svg, /A ∩ B ∩ C = \{ 4 \}/);

  const bij = analyzeVennFunctionRelation('1, 2, 3', 'a, b, c', [
    { id: '1', from: '1', to: 'a' },
    { id: '2', from: '2', to: 'b' },
    { id: '3', from: '3', to: 'c' },
  ]);
  assert.equal(bij.isFunction, true);
  assert.equal(bij.isBijective, true);
  assert.match(bij.classification, /Bijetiva/);

  const notFn = analyzeVennFunctionRelation('1, 2', 'a, b', [
    { id: '1', from: '1', to: 'a' },
    { id: '2', from: '1', to: 'b' },
    { id: '3', from: '2', to: 'b' },
  ]);
  assert.equal(notFn.isFunction, false);
  assert.match(notFn.classification, /Não é função/);

  const fnSvg = renderChartSpecToSvg({
    ...spec,
    setsDiagramMode: 'function',
    setsElementsA: '1, 2, 3',
    setsElementsB: 'a, b, c',
    setsFunctionLabel: 'g',
    setsFunctionPairs: [
      { id: '1', from: '1', to: 'a' },
      { id: '2', from: '2', to: 'b' },
      { id: '3', from: '3', to: 'c' },
    ],
  });
  assert.equal(fnSvg.errors.length, 0);
  assert.match(fnSvg.svg, /g : A → B/);
  assert.match(fnSvg.svg, /CD\(g\)/);
  assert.match(fnSvg.svg, /Bijetiva/);
});

test('delimited viewport zoom keeps title, legend and root viewBox fixed while scaling inner clipped plot area', () => {
  const base = createDefaultChartSpec('cartesian');
  const out = renderChartSpecToSvg({
    ...base,
    title: 'Parábola Fixa no Topo',
    chartZoom: 2,
    chartPanX: 15,
    chartPanY: -10,
  });
  assert.equal(out.errors.length, 0);
  assert.match(out.svg, /viewBox="0 0 640 390"/);
  assert.match(out.svg, /<clipPath id="zoomArea-cart-/);
  assert.match(out.svg, /scale\(2\.000\)/);
  const clipIdx = out.svg.indexOf('clip-path="url(#zoomArea-cart-');
  const titleIdx = out.svg.indexOf('Parábola Fixa no Topo');
  assert.ok(titleIdx > 0 && titleIdx < clipIdx, 'Title must render outside clipped plot zoom group');
});

test('cartesian supports small/medium/large point sizes, f(x)/y notation, and custom axis tick positions', () => {
  const base = createDefaultChartSpec('cartesian');
  const smallOut = renderChartSpecToSvg({
    ...base,
    cartesianPointSize: 'small',
    cartesianFunctionNotation: 'y',
    cartesianXTickPosition: 'above',
    cartesianYTickPosition: 'right',
    cartesianTickOffset: 6,
    points: [
      { id: 'p1', x: 1, y: 2, label: 'P', showCoords: true, filled: true, color: '#0F172A' },
    ],
  });
  assert.equal(smallOut.errors.length, 0);
  assert.match(smallOut.svg, /r="2\.8"/);
  assert.match(smallOut.svg, />y<\/text>/);
  assert.match(smallOut.svg, /y = 0\.5x(?:²|\^2) - 1/);

  const medOut = renderChartSpecToSvg({ ...base, cartesianPointSize: 'medium' });
  assert.match(medOut.svg, /r="3\.6"/);

  const hiddenTicksOut = renderChartSpecToSvg({
    ...base,
    cartesianXTickPosition: 'none',
    cartesianYTickPosition: 'none',
  });
  assert.equal(hiddenTicksOut.errors.length, 0);
  assert.doesNotMatch(hiddenTicksOut.svg, /text-anchor="end">-2<\/text>/);
});

test('number-line highest-bar hatching builds stepped closed paths capped by active interval elevations', () => {
  const base = createDefaultChartSpec('number-line');
  const out = renderChartSpecToSvg({
    ...base,
    numberLineMin: -2,
    numberLineMax: 6,
    numberLineSetOp: 'union',
    numberLineHatchHeightMode: 'highest-bar',
    numberLineIntervalElevation: 26,
    numberLineIntervals: [
      { id: 'a', from: -1, to: 2, leftInclusive: true, rightInclusive: false, color: '#1D4ED8', label: '' },
      { id: 'b', from: 1, to: 5, leftInclusive: true, rightInclusive: true, color: '#B45309', label: '' },
    ],
  });
  assert.equal(out.errors.length, 0);
  assert.match(out.svg, /<path d="M [\d.]+ [\d.]+ L .* Z" fill="url\(#nlHatch-/);
  assert.match(out.svg, /A ∪ B = \[-1, 5\]/);
});

test('fractions diagram applies custom fractionResultColor across operations', () => {
  const base = createDefaultChartSpec('fractions');
  const out = renderChartSpecToSvg({
    ...base,
    fractionMode: 'add',
    fractionNumerator: 1,
    fractionDenominator: 4,
    fractionNumerator2: 1,
    fractionDenominator2: 2,
    fractionResultColor: '#9333EA',
  });
  assert.equal(out.errors.length, 0);
  assert.match(out.svg, /#9333EA/);
});

test('customTexts renders unlimited rotated multi-line annotations inside the drawing area of every chart kind', () => {
  const sampleTexts = [
    {
      id: 'ct-1',
      text: 'Zona Crítica\n(Assíntota)',
      xPct: 28,
      yPct: 35,
      rotation: -35,
      fontSize: 14,
      color: '#BE123C',
      bold: true,
      italic: true,
      bgColor: '#FEF3C7',
      showHalo: true,
    },
    {
      id: 'ct-2',
      text: 'Texto livre <100%>',
      xPct: 112,
      yPct: -8,
      rotation: 90,
      fontSize: 12,
      color: '#1D4ED8',
      bold: false,
      italic: false,
      bgColor: 'none',
      showHalo: true,
    },
  ];

  const kinds = ['cartesian', 'number-line', 'fractions', 'sets', 'line', 'bar', 'scatter', 'pie'] as const;
  for (const kind of kinds) {
    const spec = { ...createDefaultChartSpec(kind), customTexts: sampleTexts };
    const out = renderChartSpecToSvg(spec);
    assert.equal(out.errors.length, 0, `${kind} failed`);
    assert.match(out.svg, /data-custom-text-id="ct-1"/);
    assert.match(out.svg, /data-custom-text-id="ct-2"/);
    assert.match(out.svg, /rotate\(-35\.0\)/);
    assert.match(out.svg, /rotate\(90\.0\)/);
    assert.match(out.svg, /Zona Crítica/);
    assert.match(out.svg, /Texto livre &lt;100%&gt;/);
    assert.match(out.svg, /fill="#FEF3C7"/);

    const metrics = extractCustomTextOverlayPositions(out.svg);
    assert.equal(metrics.items.length, 2, `${kind} overlay metric count`);
    assert.ok(metrics.items[0].bw > 40 && metrics.items[0].bh > 40);
  }
});

test('customTexts overlay screen coordinates follow delimited zoom and pan accurately', () => {
  const base = createDefaultChartSpec('cartesian');
  const spec = {
    ...base,
    chartZoom: 2,
    chartPanX: 25,
    chartPanY: -15,
    customTexts: [
      { id: 'z1', text: 'Pico', xPct: 50, yPct: 50, rotation: 45, color: '#0F172A' },
    ],
  };
  const out = renderChartSpecToSvg(spec);
  const unzoomedOut = renderChartSpecToSvg({ ...spec, chartZoom: 1, chartPanX: 0, chartPanY: 0 });
  const mZoom = extractCustomTextOverlayPositions(out.svg).items[0];
  const mPlain = extractCustomTextOverlayPositions(unzoomedOut.svg).items[0];
  assert.ok(mZoom && mPlain);
  assert.notEqual(mZoom.sx, mPlain.sx);
  assert.notEqual(mZoom.sy, mPlain.sy);
});

test('legendScale scales floating, right, and bottom legends independently without changing title or tick sizes', () => {
  const cartBase = createDefaultChartSpec('cartesian');
  const cartDefault = renderChartSpecToSvg({ ...cartBase, legendPosition: 'top', legendScale: 1 });
  const cartLarge = renderChartSpecToSvg({ ...cartBase, legendPosition: 'top', legendScale: 1.8 });
  const cartSmall = renderChartSpecToSvg({ ...cartBase, legendPosition: 'top', legendScale: 0.7 });

  assert.equal(cartLarge.errors.length, 0);
  // Title stays font-size="14", ticks stay font-size="10.5", while legend text changes independently
  assert.match(cartLarge.svg, /font-size="14" font-weight="bold"[^>]*>Gráfico da Função/);
  assert.match(cartLarge.svg, /font-size="18\.9"[^>]*>f\(x\) = 0\.5x² - 1/);
  assert.match(cartSmall.svg, /font-size="7\.3"[^>]*>f\(x\) = 0\.5x² - 1/);

  // Floating legend bounding box width and height scale proportionally
  const boxDef = /<rect x="[\d.]+" y="[\d.]+" width="([\d.]+)" height="([\d.]+)" rx="4" fill="#FFFFFF" fill-opacity="0\.92"/.exec(
    cartDefault.svg
  );
  const boxLarge = /<rect x="[\d.]+" y="[\d.]+" width="([\d.]+)" height="([\d.]+)" rx="4" fill="#FFFFFF" fill-opacity="0\.92"/.exec(
    cartLarge.svg
  );
  assert.ok(boxDef && boxLarge);
  assert.ok(Number(boxLarge[1]) > Number(boxDef[1]) * 1.4);
  assert.ok(Number(boxLarge[2]) > Number(boxDef[2]) * 1.4);

  // Tabular line & pie legends also scale independently
  const lineLarge = renderChartSpecToSvg({
    ...createDefaultChartSpec('line'),
    legendPosition: 'top',
    legendScale: 1.6,
  });
  assert.match(lineLarge.svg, /font-size="16\.8"[^>]*>Grupo Experimental/);

  const pieRightLarge = renderChartSpecToSvg({
    ...createDefaultChartSpec('pie'),
    legendPosition: 'right',
    legendScale: 1.7,
  });
  assert.match(pieRightLarge.svg, /font-size="17\.3"[^>]*>Ensino Superior/);
});

test('textColorMode custom overrides all text fills across every chart kind while keeping geometry intact', () => {
  const customHex = '#B91C1C';
  const kinds = ['cartesian', 'number-line', 'fractions', 'sets', 'line', 'bar', 'scatter', 'pie'] as const;

  for (const kind of kinds) {
    const base = createDefaultChartSpec(kind);
    const customSpec = {
      ...base,
      textColorMode: 'custom' as const,
      textColor: customHex,
      customTexts: [
        {
          id: 't-global',
          text: 'Anotação',
          xPct: 50,
          yPct: 50,
          rotation: 0,
          color: '#1D4ED8',
          bgColor: 'none' as const,
        },
      ],
    };
    const out = renderChartSpecToSvg(customSpec);
    assert.equal(out.errors.length, 0, `${kind} failed`);

    // Every <text ...> element must have fill="#B91C1C"
    const textTags = out.svg.match(/<text\b[^>]*>/g) || [];
    assert.ok(textTags.length > 0, `${kind} has text tags`);
    for (const tag of textTags) {
      assert.match(tag, new RegExp(`fill="${customHex}"`), `${kind} text tag missing override: ${tag}`);
    }

    // Default mode restores standard colors (customHex should not replace default title ink #0F172A)
    const defOut = renderChartSpecToSvg({ ...customSpec, textColorMode: 'default' });
    assert.match(defOut.svg, /fill="#0F172A"/);
  }
});

test('fractions operations render exact improper operands (7/4 + 3/4 = 5/2) with matching unit sizes', () => {
  const base = createDefaultChartSpec('fractions');
  const out = renderChartSpecToSvg({
    ...base,
    fractionMode: 'add',
    fractionNumerator: 7,
    fractionDenominator: 4,
    fractionNumerator2: 3,
    fractionDenominator2: 4,
    fractionFillColor: '#1D4ED8',
    fractionFillColor2: '#B45309',
    fractionResultColor: '#0F766E',
  });
  assert.equal(out.errors.length, 0);

  // Top row must have 3 outer circles (2 for 7/4, 1 for 3/4) + Bottom row must have 3 outer circles (10/4)
  const outerCircles = [...out.svg.matchAll(/<circle cx="([\d.]+)" cy="([\d.]+)" r="([\d.]+)" fill="none" stroke="#0F172A" stroke-width="1\.8"\/>/g)];
  assert.equal(outerCircles.length, 6, 'Expected 2+1 top circles and 3 bottom circles');

  // Top-row circles must share the exact same radius (cx/cy order: top 3 circles come before bottom 3 circles)
  const topRadii = outerCircles.slice(0, 3).map((m) => m[3]);
  assert.equal(topRadii[0], topRadii[1]);
  assert.equal(topRadii[1], topRadii[2]);

  // Exact sector fills: 7 + 7 = 14 blue (#1D4ED8), 3 + 3 = 6 orange (#B45309), 1 + 1 + 2 = 4 empty (#F1F5F9)
  const blueWedges = (out.svg.match(/<path d="[^"]+" fill="#1D4ED8"/g) || []).length;
  const orangeWedges = (out.svg.match(/<path d="[^"]+" fill="#B45309"/g) || []).length;
  const emptyWedges = (out.svg.match(/<path d="[^"]+" fill="#F1F5F9"/g) || []).length;
  assert.equal(blueWedges, 14);
  assert.equal(orangeWedges, 6);
  assert.equal(emptyWedges, 4);
  assert.match(out.svg, /Resultado unido: 5\/2/);
});

test('fractions subtraction keeps whole left units intact (7/4 - 3/4) and formats negative results cleanly (1/4 - 3/4)', () => {
  const base = createDefaultChartSpec('fractions');
  const posSub = renderChartSpecToSvg({
    ...base,
    fractionMode: 'subtract',
    fractionNumerator: 7,
    fractionDenominator: 4,
    fractionNumerator2: 3,
    fractionDenominator2: 4,
    fractionFillColor: '#1D4ED8',
    fractionFillColor2: '#B45309',
    fractionResultColor: '#0F766E',
  });
  assert.equal(posSub.errors.length, 0);
  // Remaining 4/4 in unit 0 in result color (#0F766E), 3 crossed-out wedges in unit 1 with hatch pattern
  const resWedges = (posSub.svg.match(/<path d="[^"]+" fill="#0F766E"/g) || []).length;
  const hatchedWedges = (posSub.svg.match(/fill="url\(#frSub-/g) || []).length;
  assert.equal(resWedges, 4);
  assert.equal(hatchedWedges, 3);
  assert.match(posSub.svg, /Restante \(resultado\): 1</);

  const negSub = renderChartSpecToSvg({
    ...base,
    fractionMode: 'subtract',
    fractionNumerator: 1,
    fractionDenominator: 4,
    fractionNumerator2: 3,
    fractionDenominator2: 4,
    fractionFillColor: '#1D4ED8',
    fractionFillColor2: '#B45309',
    fractionResultColor: '#9333EA',
  });
  assert.equal(negSub.errors.length, 0);
  // Negative sign rendered outside numerator instead of "-2"
  assert.doesNotMatch(negSub.svg, />-2<\/text>/);
  assert.match(negSub.svg, />−<\/text>/);
  assert.match(negSub.svg, /Diferença negativa \(défice\): -1\/2/);
  // Result shape shows 2 deficit wedges in resCol (#9333EA) + 1 canceled wedge
  const deficitWedges = (negSub.svg.match(/<path d="[^"]+" fill="#9333EA"/g) || []).length;
  assert.equal(deficitWedges, 2);
});

test('fractions multiplication handles improper area grids (7/4 × 3/4 = 21/16) and addition supports commonDen > 24', () => {
  const base = createDefaultChartSpec('fractions');
  const mulOut = renderChartSpecToSvg({
    ...base,
    fractionMode: 'multiply',
    fractionNumerator: 7,
    fractionDenominator: 4,
    fractionNumerator2: 3,
    fractionDenominator2: 4,
    fractionResultColor: '#0F766E',
  });
  assert.equal(mulOut.errors.length, 0);
  // 2 horizontal unit squares -> 1 bold vertical divider with stroke-width="2.1"
  assert.match(mulOut.svg, /stroke-width="2\.1"/);
  const overlapCells = (mulOut.svg.match(/fill="#0F766E" fill-opacity="0\.94"/g) || []).length;
  assert.equal(overlapCells, 21);
  assert.match(mulOut.svg, /Área sobreposta: 7×3 de 4×4 por unidade \(= 21\/16\)/);

  // 1/5 + 1/6 = 11/30 (commonDen = 30 > 24 must draw exact 30 sectors, not 24)
  const add30 = renderChartSpecToSvg({
    ...base,
    fractionMode: 'add',
    fractionNumerator: 1,
    fractionDenominator: 5,
    fractionNumerator2: 1,
    fractionDenominator2: 6,
    fractionFillColor: '#1D4ED8',
    fractionFillColor2: '#B45309',
  });
  assert.equal(add30.errors.length, 0);
  // Result circle alone has 6 blue + 5 orange + 19 empty wedges = 30 wedges (plus 5 + 6 in top row)
  const totalWedges = (add30.svg.match(/<path d="M [\d.]+ [\d.]+ L /g) || []).length;
  assert.equal(totalWedges, 5 + 6 + 30);
  assert.match(add30.svg, /Resultado unido: 11\/30/);
});

test('fractions compare mode keeps identical physical unit sizes across rows', () => {
  const base = createDefaultChartSpec('fractions');
  const cmpOut = renderChartSpecToSvg({
    ...base,
    fractionMode: 'compare',
    fractionShape: 'rectangle',
    fractionNumerator: 5,
    fractionDenominator: 1,
    fractionNumerator2: 1,
    fractionDenominator2: 2,
  });
  assert.equal(cmpOut.errors.length, 0);
  const unitOutlines = [...cmpOut.svg.matchAll(/fill="none" stroke="#0F172A" stroke-width="2" rx="2"\/>/g)];
  assert.equal(unitOutlines.length, 6, '5 whole rectangles in row 1 + 1 whole rectangle in row 2');
  const widths = [...cmpOut.svg.matchAll(/<rect x="[\d.]+" y="[\d.]+" width="([\d.]+)" height="([\d.]+)" fill="none" stroke="#0F172A" stroke-width="2" rx="2"\/>/g)].map((m) => m[1]);
  assert.equal(widths.length, 6);
  for (const w of widths) {
    assert.equal(w, widths[0], 'All compared whole rectangles must share exact same width');
  }
});

test('legendOffsetX and legendOffsetY apply fine translation across cartesian, line, bar, scatter, and pie charts', () => {
  const kinds = ['cartesian', 'line', 'bar', 'scatter', 'pie'] as const;
  for (const kind of kinds) {
    const base = createDefaultChartSpec(kind);
    const defaultOut = renderChartSpecToSvg({
      ...base,
      legendPosition: kind === 'pie' ? 'right' : 'top',
      legendOffsetX: 0,
      legendOffsetY: 0,
    });
    assert.equal(defaultOut.errors.length, 0);
    assert.match(defaultOut.svg, /data-chart-legend="true">/);

    const movedOut = renderChartSpecToSvg({
      ...base,
      legendPosition: kind === 'pie' ? 'right' : 'top',
      legendOffsetX: -48,
      legendOffsetY: 22,
    });
    assert.equal(movedOut.errors.length, 0);
    assert.match(movedOut.svg, /data-chart-legend="true" transform="translate\(-48\.0, 22\.0\)"/);
  }

  // Clamping extreme out-of-range offsets prevents disappearing completely
  const clampedOut = renderChartSpecToSvg({
    ...createDefaultChartSpec('cartesian'),
    legendOffsetX: 9999,
    legendOffsetY: -9999,
  });
  assert.match(clampedOut.svg, /data-chart-legend="true" transform="translate\(420\.0, -320\.0\)"/);
});


