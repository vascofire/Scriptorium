import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  RIGOR_PRESET_SPECS,
  applyRigorPreset,
  getDefaultCalibrationConfig,
  resolveEffectiveGlobalGates,
  resolveEffectiveGlobalMinWords,
  resolveEffectiveSectionTargets,
} from './evaluationCalibration';

describe('evaluationCalibration pure model', () => {
  it('scales global and per-section targets deterministically across presets', () => {
    const guiado = applyRigorPreset('guiado');
    const padrao = applyRigorPreset('padrao');
    const rigoroso = applyRigorPreset('rigoroso');

    assert.equal(resolveEffectiveGlobalMinWords(1000, guiado), 700);
    assert.equal(resolveEffectiveGlobalMinWords(1000, padrao), 1000);
    assert.equal(resolveEffectiveGlobalMinWords(1000, rigoroso), 1250);

    const secGuiado = resolveEffectiveSectionTargets({
      role: 'metodologia',
      baseRequired: true,
      baseWeight: 2,
      baseMinWords: 400,
      baseMinCitations: 2,
      calibration: guiado,
    });
    const secRigoroso = resolveEffectiveSectionTargets({
      role: 'metodologia',
      baseRequired: true,
      baseWeight: 2,
      baseMinWords: 400,
      baseMinCitations: 2,
      calibration: rigoroso,
    });

    assert.equal(secGuiado.minWords, 280);
    assert.equal(secGuiado.minCitations, 1);
    assert.equal(secRigoroso.minWords, 500);
    assert.equal(secRigoroso.minCitations, 3);
    assert.ok(RIGOR_PRESET_SPECS.guiado.volumeCaps.veryLow > RIGOR_PRESET_SPECS.rigoroso.volumeCaps.veryLow);
  });

  it('applies custom per-section overrides and global min words override', () => {
    const custom = getDefaultCalibrationConfig('padrao');
    custom.preset = 'personalizado';
    custom.globalMinWordsOverride = 2200;
    custom.sectionOverrides.discussao = {
      required: false,
      weight: 3.5,
      minWords: 600,
      minCitations: 4,
    };
    custom.gates.volumeCap = false;

    assert.equal(resolveEffectiveGlobalMinWords(6000, custom), 2200);
    const eff = resolveEffectiveSectionTargets({
      role: 'discussao',
      baseRequired: true,
      baseWeight: 1.5,
      baseMinWords: 400,
      baseMinCitations: 2,
      calibration: custom,
    });
    assert.equal(eff.required, false);
    assert.equal(eff.weight, 3.5);
    assert.equal(eff.minWords, 600);
    assert.equal(eff.minCitations, 4);
    assert.equal(resolveEffectiveGlobalGates(custom).volumeCap, false);
    assert.equal(resolveEffectiveGlobalGates(custom).citationsCap, true);
  });
});
