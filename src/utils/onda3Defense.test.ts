import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFENSE_CHECKLIST_ITEMS,
  DEFENSE_DURATION_OPTIONS,
  DEFENSE_POSTURE_TIPS,
  SPECIAL_MODE_GUIDES,
} from '../data/onda3GuideData';
import type { WorkModeId } from '../types/editor';
import {
  buildDefenseSlidePlan,
  formatDefenseScriptHtml,
  formatTimerClock,
  getSpecialModeGuide,
} from './onda3Defense';

const ALL_MODES: WorkModeId[] = [
  'monografia',
  'dissertacao',
  'tese',
  'tese-artigos',
  'projeto-pesquisa',
  'protocolo-revisao',
  'artigo-cientifico',
  'resumo-expandido',
  'relato-caso',
  'relatorio-tecnico',
  'web',
  'livre',
];

test('SPECIAL_MODE_GUIDES covers all 12 work modes with PT/EN copy and accurate defense flags', () => {
  assert.equal(Object.keys(SPECIAL_MODE_GUIDES).length, 12);

  for (const modeId of ALL_MODES) {
    const guide = SPECIAL_MODE_GUIDES[modeId];
    assert.ok(guide, `Missing guide for mode ${modeId}`);
    assert.equal(guide.modeId, modeId);
    assert.ok(guide.titlePt.trim().length > 0);
    assert.ok(guide.titleEn.trim().length > 0);
    assert.ok(guide.focusLabelPt.trim().length > 0);
    assert.ok(guide.focusLabelEn.trim().length > 0);
    assert.ok(guide.goalPt.trim().length > 0);
    assert.ok(guide.goalEn.trim().length > 0);
    assert.ok(guide.keySectionsPt.length >= 3);
    assert.ok(guide.keySectionsEn.length >= 3);
    assert.ok(guide.pitfallsPt.length >= 2);
    assert.ok(guide.pitfallsEn.length >= 2);
    assert.ok(guide.deliveryTipPt.trim().length > 0);
    assert.ok(guide.deliveryTipEn.trim().length > 0);

    const expectedDefense = modeId !== 'web' && modeId !== 'livre';
    assert.equal(
      guide.hasOralDefense,
      expectedDefense,
      `Unexpected hasOralDefense for ${modeId}`
    );
  }

  assert.equal(getSpecialModeGuide('relatorio-tecnico').family, 'tecnico');
  assert.equal(getSpecialModeGuide('projeto-pesquisa').family, 'proposta');
  assert.equal(getSpecialModeGuide('protocolo-revisao').family, 'proposta');
  assert.equal(getSpecialModeGuide('web').family, 'nao-academico');
});

test('DEFENSE_CHECKLIST_ITEMS and DEFENSE_POSTURE_TIPS have unique IDs and bilingual copy', () => {
  assert.ok(DEFENSE_CHECKLIST_ITEMS.length >= 4);
  const ids = new Set<string>();
  for (const item of DEFENSE_CHECKLIST_ITEMS) {
    assert.ok(!ids.has(item.id), `Duplicate checklist ID ${item.id}`);
    ids.add(item.id);
    assert.ok(item.id.startsWith('mg_def_'));
    assert.ok(item.labelPt.trim().length > 0);
    assert.ok(item.labelEn.trim().length > 0);
  }

  assert.ok(DEFENSE_POSTURE_TIPS.length >= 4);
  const tipIds = new Set<string>();
  for (const tip of DEFENSE_POSTURE_TIPS) {
    assert.ok(!tipIds.has(tip.id), `Duplicate tip ID ${tip.id}`);
    tipIds.add(tip.id);
    assert.ok(tip.titlePt.trim().length > 0);
    assert.ok(tip.titleEn.trim().length > 0);
    assert.ok(tip.bodyPt.trim().length > 0);
    assert.ok(tip.bodyEn.trim().length > 0);
  }
});

test('buildDefenseSlidePlan sums exactly to durationMinutes across all modes and durations', () => {
  const testedModes: WorkModeId[] = [
    'monografia',
    'projeto-pesquisa',
    'protocolo-revisao',
    'relatorio-tecnico',
    'artigo-cientifico',
    'resumo-expandido',
    'relato-caso',
    'web',
    'livre',
  ];

  for (const mode of testedModes) {
    for (const duration of DEFENSE_DURATION_OPTIONS) {
      const plan = buildDefenseSlidePlan({ mode, durationMinutes: duration, locale: 'pt' });
      assert.equal(plan.modeId, mode);
      assert.equal(plan.durationMinutes, duration);
      assert.ok(plan.slides.length >= 4);
      assert.ok(plan.totalSlides >= plan.slides.length);
      assert.ok(plan.estimatedMinutesPerSlide > 0);

      const sumMinutes = Math.round(plan.slides.reduce((acc, s) => acc + s.minutes, 0) * 100) / 100;
      assert.equal(
        sumMinutes,
        duration,
        `Minutes mismatch for mode=${mode} duration=${duration}: got ${sumMinutes}`
      );
      for (const slide of plan.slides) {
        assert.ok(slide.minutes > 0);
        assert.ok(slide.slideCount >= 1);
        assert.ok(slide.bulletPrompts.length >= 2);
      }
    }
  }
});

test('buildDefenseSlidePlan injects Compass anchors and localizes cleanly', () => {
  const ptPlan = buildDefenseSlidePlan({
    mode: 'monografia',
    durationMinutes: 15,
    locale: 'pt',
    compass: {
      researchQuestion: 'Como melhorar a adesão ao tratamento?',
      generalObjective: 'Avaliar fatores de adesão terapêutica.',
      methodSummary: 'Estudo transversal com 120 pacientes.',
    },
  });

  const allAnchorsPt = ptPlan.slides.map((s) => s.anchorNote || '').filter(Boolean);
  assert.equal(allAnchorsPt.length, 3);
  assert.ok(allAnchorsPt.some((a) => a.includes('adesão')));
  assert.ok(allAnchorsPt.some((a) => a.includes('Avaliar fatores')));
  assert.ok(allAnchorsPt.some((a) => a.includes('120 pacientes')));

  const enPlan = buildDefenseSlidePlan({
    mode: 'relatorio-tecnico',
    durationMinutes: 10,
    locale: 'en',
  });
  assert.ok(enPlan.slides[0].title.includes('Cover'));
  assert.ok(enPlan.slides.some((s) => s.title.includes('Recommendations')));
});

test('formatTimerClock formats durations safely and clamps negatives', () => {
  assert.equal(formatTimerClock(0), '00:00');
  assert.equal(formatTimerClock(-15), '00:00');
  assert.equal(formatTimerClock(59), '00:59');
  assert.equal(formatTimerClock(60), '01:00');
  assert.equal(formatTimerClock(900), '15:00');
  assert.equal(formatTimerClock(125.9), '02:05');
});

test('formatDefenseScriptHtml produces editable [ ] prompts and includes Compass anchor', () => {
  const plan = buildDefenseSlidePlan({
    mode: 'projeto-pesquisa',
    durationMinutes: 20,
    locale: 'pt',
    compass: {
      researchQuestion: 'Qual o impacto do ensino híbrido?',
    },
  });
  const html = formatDefenseScriptHtml(plan, 'pt');
  assert.ok(html.includes('<h2>Roteiro de Slides & Defesa Oral (20 min'));
  assert.ok(html.includes('[ '));
  assert.ok(html.includes(' ]'));
  assert.ok(html.includes('Qual o impacto do ensino híbrido?'));
});
