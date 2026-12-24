import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { CrossInsight } from './crossReasoning';
import {
  mapInsightToStation,
  mapLegacyTabToStation,
  mapMentorStageToStation,
} from './journeyRouting';

function makeInsight(target: CrossInsight['target']): CrossInsight {
  return {
    id: 'test-insight',
    category: 'coerencia',
    severity: 'info',
    title: 'Test',
    message: 'Test',
    actionLabel: 'Open',
    target,
  } as unknown as CrossInsight;
}

describe('journeyRouting', () => {
  it('maps legacy tabs and sub-tabs to the expected stations', () => {
    assert.equal(mapLegacyTabToStation('citacoes', 'fases', 'revisao'), 'leituras');
    assert.equal(mapLegacyTabToStation('live', 'fases', 'revisao'), 'estacao-4');
    assert.equal(mapLegacyTabToStation('revisao', 'fases', 'guia'), 'estacao-6');
    assert.equal(mapLegacyTabToStation('revisao', 'fases', 'revisao'), 'estacao-5');
    assert.equal(mapLegacyTabToStation('planejar', 'bussola', 'revisao'), 'estacao-2');
    assert.equal(mapLegacyTabToStation('planejar', 'esquemas', 'revisao'), 'estacao-3');
    assert.equal(mapLegacyTabToStation('planejar', 'ideias', 'revisao'), 'estacao-1');
    assert.equal(mapLegacyTabToStation('planejar', '20q', 'revisao'), 'estacao-1');
    assert.equal(mapLegacyTabToStation('planejar', 'fases', 'revisao'), 'estacao-0');
  });

  it('maps cross-reasoning insights to the appropriate target station', () => {
    assert.equal(mapInsightToStation(makeInsight({ tab: 'citacoes' })), 'leituras');
    assert.equal(mapInsightToStation(makeInsight({ tab: 'live' })), 'estacao-4');
    assert.equal(mapInsightToStation(makeInsight({ tab: 'revisao', reviewSub: 'guia' })), 'estacao-6');
    assert.equal(mapInsightToStation(makeInsight({ tab: 'revisao', jurySub: 'banca' })), 'estacao-6');
    assert.equal(mapInsightToStation(makeInsight({ tab: 'revisao', reviewSub: 'revisao' })), 'estacao-5');
    assert.equal(
      mapInsightToStation(makeInsight({ tab: 'planejar', planningSub: 'bussola', focusField: 'objective' })),
      'estacao-2'
    );
    assert.equal(
      mapInsightToStation(makeInsight({ tab: 'planejar', planningSub: 'bussola', focusField: 'hypothesis' })),
      'estacao-2'
    );
    assert.equal(
      mapInsightToStation(makeInsight({ tab: 'planejar', planningSub: 'bussola', focusField: 'problem' })),
      'estacao-1'
    );
    assert.equal(mapInsightToStation(makeInsight({ tab: 'planejar', planningSub: 'esquemas' })), 'estacao-3');
    assert.equal(mapInsightToStation(makeInsight({ tab: 'planejar', planningSub: 'ideias' })), 'estacao-1');
    assert.equal(mapInsightToStation(makeInsight({ tab: 'planejar', planningSub: '20q' })), 'estacao-1');
    assert.equal(mapInsightToStation(makeInsight({ tab: 'planejar', planningSub: 'fases' })), 'estacao-0');
  });

  it('maps mentor stages to journey stations with estacao-4 fallback', () => {
    assert.equal(mapMentorStageToStation('descoberta'), 'estacao-1');
    assert.equal(mapMentorStageToStation('tema'), 'estacao-1');
    assert.equal(mapMentorStageToStation('pergunta'), 'estacao-1');
    assert.equal(mapMentorStageToStation('objetivos'), 'estacao-2');
    assert.equal(mapMentorStageToStation('hipotese'), 'estacao-2');
    assert.equal(mapMentorStageToStation('metodo'), 'estacao-3');
    assert.equal(mapMentorStageToStation('esqueleto'), 'estacao-3');
    assert.equal(mapMentorStageToStation('estrutura'), 'estacao-3');
    assert.equal(mapMentorStageToStation('redacao'), 'estacao-4');
    assert.equal(mapMentorStageToStation('revisao'), 'estacao-5');
    assert.equal(mapMentorStageToStation('defesa'), 'estacao-6');
    assert.equal(mapMentorStageToStation('entrega'), 'estacao-6');
    assert.equal(mapMentorStageToStation('unknown-stage'), 'estacao-4');
  });
});
