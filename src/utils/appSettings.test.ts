import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_EDITOR_SETTINGS,
  filterSettingsCategories,
  normalizeEditorSettings,
  resolveFontFamilyCss,
} from './appSettings';

test('normalizeEditorSettings clamps numeric ranges and rejects invalid values', () => {
  const normalized = normalizeEditorSettings({
    editorFontSizePx: 99,
    editorLineHeight: 0.5,
    editorMaxWidthPx: 2000,
    autosaveIntervalSec: -4,
    maxVersionHistory: 200,
    editorFontFamily: 'InvalidFont' as never,
    defaultOutputFormat: 'weird' as never,
    spellcheckEnabled: false,
  });

  assert.equal(normalized.editorFontSizePx, 22);
  assert.equal(normalized.editorLineHeight, 1.3);
  assert.equal(normalized.editorMaxWidthPx, 960);
  assert.equal(normalized.autosaveIntervalSec, 1);
  assert.equal(normalized.maxVersionHistory, 50);
  assert.equal(normalized.editorFontFamily, 'Source Serif 4');
  assert.equal(normalized.defaultOutputFormat, 'free');
  assert.equal(normalized.spellcheckEnabled, false);
});

test('DEFAULT_EDITOR_SETTINGS returns consistent initial defaults', () => {
  const def = DEFAULT_EDITOR_SETTINGS();
  assert.equal(def.editorFontFamily, 'Source Serif 4');
  assert.equal(def.editorFontSizePx, 16.5);
  assert.equal(def.editorLineHeight, 1.75);
  assert.equal(def.editorMaxWidthPx, 794);
  assert.equal(def.autosaveEnabled, true);
  assert.equal(def.autosaveIntervalSec, 2);
});

test('filterSettingsCategories matches keywords accurately', () => {
  const all = filterSettingsCategories('');
  assert.equal(all.length, 6);

  const apa = filterSettingsCategories('normas');
  assert.equal(apa.length, 1);
  assert.equal(apa[0].id, 'academico');

  const zoom = filterSettingsCategories('zoom');
  assert.equal(zoom.length, 1);
  assert.equal(zoom[0].id, 'visualizacao');

  const autosave = filterSettingsCategories('autosave');
  assert.ok(autosave.length >= 1);
  assert.ok(autosave.some((c) => c.id === 'guardar'));
});

test('resolveFontFamilyCss maps all valid fonts safely', () => {
  assert.match(resolveFontFamilyCss('Source Serif 4'), /Source Serif 4/);
  assert.match(resolveFontFamilyCss('Plus Jakarta Sans'), /Plus Jakarta Sans/);
  assert.match(resolveFontFamilyCss('JetBrains Mono'), /JetBrains Mono/);
  assert.match(resolveFontFamilyCss('Times New Roman'), /Times New Roman/);
  assert.match(resolveFontFamilyCss('Arial'), /Arial/);
  assert.match(resolveFontFamilyCss('Calibri'), /Calibri/);
});
