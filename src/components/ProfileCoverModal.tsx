import React, { useRef, useState } from 'react';
import { Award, Check, Copy, Download, FileUp, ImagePlus, Languages, Plus, Search, Trash2, Upload, X } from 'lucide-react';
import { BUILT_IN_PROFILES, PRESET_INSIGNIA_SVGS } from '../data/academicCatalog';
import type {
  AcademicMeta,
  AcronymEntry,
  GlossaryEntry,
  InsigniaLayout,
  InstitutionProfile,
  PageNumberPosition,
  PostTextualBlock,
  PreTextualNumbering,
  RunningHeadMode,
  SymbolEntry,
} from '../types/editor';
import {
  extractAcronymsFromHtml,
  extractSymbolsFromHtml,
  formatPostTextualLetterLabel,
  normalizeAcronymList,
  normalizeGlossaryList,
  normalizeIndexTerms,
  normalizePostTextualBlocks,
  normalizeSymbolList,
} from '../utils/academicEngine';
import {
  buildCatalogPackJson,
  parseImportedCatalogPackJson,
} from '../utils/projectStorage';
import { SourceTag } from './SourceTag';
import { useUiLocale } from '../contexts/UiLocaleContext';
import {
  buildTitlePageNoteText,
  importProfileAdjustments,
  resolveIncludeTitlePage,
  resolveLongQuoteStyle,
  resolveTitlePageNoteLayout,
  type ProfileImportScope,
  type TitlePageNoteAlign,
  type TocLabelOption,
} from '../utils/ondaAHelpers';
import {
  resolveCoverAuthorDisplay,
  resolveCoverHeaderConfig,
  resolveInsigniaConfig,
} from '../utils/ondaBHelpers';
import {
  loadAiPreferences,
  resolveActiveModel,
  resolveActiveProvider,
} from '../utils/aiProviders';

interface NumberStepperProps {
  id?: string;
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  unit?: string;
  onChange: (next: number) => void;
}

const NumberStepper: React.FC<NumberStepperProps> = ({
  id,
  label,
  value,
  min,
  max,
  step,
  unit,
  onChange,
}) => {
  const decimals = step < 0.1 ? 2 : step < 1 ? 1 : 0;
  const clampVal = (v: number) => {
    const safe = Number.isFinite(v) ? v : min;
    return Number(Math.min(max, Math.max(min, safe)).toFixed(decimals));
  };
  return (
    <div>
      <label htmlFor={id} className="block text-[14px] mb-1 font-medium">
        {label}
        {unit ? ` (${unit})` : ''}
      </label>
      <div className="flex items-stretch gap-1">
        <button
          type="button"
          aria-label={`Diminuir ${label}`}
          onClick={() => onChange(clampVal(value - step))}
          className="px-2 rounded border text-sm font-semibold cursor-pointer hover:bg-[var(--bg-elevated)] shrink-0"
          style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
        >
          −
        </button>
        <input
          id={id}
          type="number"
          min={min}
          max={max}
          step={step}
          value={value}
          onChange={(e) => {
            const parsed = Number(e.target.value);
            if (Number.isFinite(parsed)) onChange(clampVal(parsed));
          }}
          className="w-full min-w-0 p-1.5 rounded border text-center font-code"
          style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
        />
        <button
          type="button"
          aria-label={`Aumentar ${label}`}
          onClick={() => onChange(clampVal(value + step))}
          className="px-2 rounded border text-sm font-semibold cursor-pointer hover:bg-[var(--bg-elevated)] shrink-0"
          style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
        >
          +
        </button>
      </div>
    </div>
  );
};

interface ProfileCoverModalProps {
  open: boolean;
  activeProfile: InstitutionProfile;
  allProfiles: InstitutionProfile[];
  academicMeta: AcademicMeta;
  apaPaperSizeOverride?: 'A4' | 'Letter';
  docTitle: string;
  docAuthor: string;
  docHtml?: string;
  onClose: () => void;
  onSelectProfile: (profileId: string, resolvedProfile?: InstitutionProfile) => void;
  onChangeApaPaperSize?: (size: 'A4' | 'Letter') => void;
  onSaveCustomProfile: (profile: InstitutionProfile) => void;
  onDeleteCustomProfile: (profileId: string) => void;
  onSaveAcademicMeta: (meta: AcademicMeta) => void;
  onSaveDocAuthor?: (author: string) => void;
  customAcademicStyles?: import('../types/editor').AcademicStylePreset[];
  customCitationStyles?: import('../types/editor').CitationStylePreset[];
  juryRubrics?: import('../types/editor').JuryRubricCriterion[];
  onImportCatalogPack?: (pack: import('../utils/projectStorage').ScriptoriumCatalogPack) => void;
}

export const ProfileCoverModal: React.FC<ProfileCoverModalProps> = ({
  open,
  activeProfile,
  allProfiles,
  academicMeta,
  apaPaperSizeOverride = 'A4',
  docTitle,
  docAuthor,
  docHtml = '',
  onClose,
  onSelectProfile,
  onChangeApaPaperSize,
  onSaveCustomProfile,
  onDeleteCustomProfile,
  onSaveAcademicMeta,
  onSaveDocAuthor,
  customAcademicStyles,
  customCitationStyles,
  juryRubrics,
  onImportCatalogPack,
}) => {
  const { pick, uiLocale } = useUiLocale();
  const [tab, setTab] = useState<'perfil' | 'insignias' | 'paginacao' | 'metadados'>('perfil');
  const [draftProfile, setDraftProfile] = useState<InstitutionProfile>(activeProfile);
  const [draftMeta, setDraftMeta] = useState<AcademicMeta>(academicMeta);
  const [draftAuthor, setDraftAuthor] = useState<string>(docAuthor);
  const [translatingAbstract, setTranslatingAbstract] = useState(false);
  const [translateError, setTranslateError] = useState<string | null>(null);
  const [kwInput, setKwInput] = useState(academicMeta.keywords.join(', '));
  const [indexTermsInput, setIndexTermsInput] = useState((academicMeta.indexTerms || []).join(', '));
  const [feedback, setFeedback] = useState<string | null>(null);
  const [importSourceId, setImportSourceId] = useState<string>('');
  const [importScope, setImportScope] = useState<ProfileImportScope>('all');
  const importJsonRef = useRef<HTMLInputElement | null>(null);
  const templateDocxRef = useRef<HTMLInputElement | null>(null);

  React.useEffect(() => {
    if (open) {
      setDraftProfile(activeProfile);
      setDraftMeta(academicMeta);
      setDraftAuthor(docAuthor);
      setTranslatingAbstract(false);
      setTranslateError(null);
      setKwInput(academicMeta.keywords.join(', '));
      setIndexTermsInput((academicMeta.indexTerms || []).join(', '));
      const firstOther = allProfiles.find((p) => p.id !== activeProfile.id);
      setImportSourceId(firstOther?.id || '');
      setImportScope('all');
      setFeedback(null);
    }
  }, [open, activeProfile, academicMeta, docAuthor, allProfiles]);

  if (!open) return null;

  const handleUploadImage = (
    file: File | undefined,
    target: 'countryInsigniaDataUrl' | 'institutionInsigniaDataUrl'
  ) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setDraftProfile((p) => ({
          ...p,
          cover: { ...p.cover, [target]: reader.result as string },
        }));
      }
    };
    reader.readAsDataURL(file);
  };

  const handleUploadDocxTemplate = (file: File | undefined) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setDraftProfile((p) => ({
          ...p,
          templateDocxBase64: reader.result as string,
          templateDocxName: file.name,
        }));
        setFeedback(
          pick(
            `Template OOXML "${file.name}" anexado ao perfil.`,
            `OOXML template "${file.name}" attached to profile.`
          )
        );
      }
    };
    reader.readAsDataURL(file);
  };

  const handleCloneAsCustom = (fromZero = false) => {
    const base = fromZero ? BUILT_IN_PROFILES[0] : draftProfile;
    const cloned: InstitutionProfile = {
      ...base,
      id: `custom-${Date.now()}`,
      name: fromZero
        ? pick('Novo Perfil Institucional (Do Zero)', 'New Institutional Profile (From Scratch)')
        : `${base.shortName} (${pick('Personalizado', 'Custom')})`,
      shortName: fromZero ? pick('Institucional', 'Institutional') : `${base.shortName} Custom`,
      standardFamily: 'custom',
      isBuiltIn: false,
    };
    onSaveCustomProfile(cloned);
    onSelectProfile(cloned.id, cloned);
    setDraftProfile(cloned);
    setFeedback(pick('Perfil editável criado e selecionado!', 'Editable profile created and selected!'));
  };

  const handleApplyAndSave = () => {
    const cleanMeta: AcademicMeta = {
      ...draftMeta,
      errata: (draftMeta.errata || '').trim(),
      acronyms: normalizeAcronymList(draftMeta.acronyms),
      symbols: normalizeSymbolList(draftMeta.symbols),
      glossary: normalizeGlossaryList(draftMeta.glossary),
      appendices: normalizePostTextualBlocks(draftMeta.appendices),
      annexes: normalizePostTextualBlocks(draftMeta.annexes),
      indexTerms: normalizeIndexTerms(indexTermsInput.split(/[,;\n]/)),
      keywords: kwInput
        .split(/[,;]/)
        .map((s) => s.trim())
        .filter(Boolean),
    };
    onSaveAcademicMeta(cleanMeta);
    onSaveDocAuthor?.(draftAuthor.trim());

    if (draftProfile.isBuiltIn) {
      const isApaBuiltIn =
        draftProfile.standardFamily === 'apa7' || draftProfile.standardFamily === 'apa6';
      if (isApaBuiltIn && onChangeApaPaperSize) {
        onChangeApaPaperSize(draftProfile.page.size);
      }
      const normalizeForDiff = (prof: InstitutionProfile) =>
        isApaBuiltIn ? { ...prof, page: { ...prof.page, size: 'A4' as const } } : prof;
      const comparisonBaseline =
        draftProfile.id === activeProfile.id
          ? activeProfile
          : allProfiles.find((p) => p.id === draftProfile.id) ?? activeProfile;
      const modifiedBuiltIn =
        JSON.stringify(normalizeForDiff(draftProfile)) !==
        JSON.stringify(normalizeForDiff(comparisonBaseline));
      if (modifiedBuiltIn) {
        const customCopy: InstitutionProfile = {
          ...draftProfile,
          id: `custom-${Date.now()}`,
          name: `${draftProfile.shortName} — ${pick('Personalizado', 'Custom')}`,
          shortName: `${draftProfile.shortName} (${pick('Meu', 'Mine')})`,
          isBuiltIn: false,
        };
        onSaveCustomProfile(customCopy);
        onSelectProfile(customCopy.id, customCopy);
      } else {
        onSelectProfile(draftProfile.id, draftProfile);
      }
    } else {
      onSaveCustomProfile(draftProfile);
      onSelectProfile(draftProfile.id, draftProfile);
    }
    onClose();
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(draftProfile, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${draftProfile.shortName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.profile.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportCatalogPack = () => {
    const customOnly = allProfiles.filter((p) => !p.isBuiltIn);
    const profilesToExport = customOnly.length > 0 ? customOnly : [draftProfile];
    const json = buildCatalogPackJson({
      profiles: profilesToExport,
      academicStyles: customAcademicStyles,
      citationStyles: customCitationStyles,
      juryRubrics,
    });
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'scriptorium-catalog.catalog.json';
    a.click();
    URL.revokeObjectURL(url);
    setFeedback(
      pick(
        `Pacote exportado com ${profilesToExport.length} perfil(is)!`,
        `Catalog pack exported with ${profilesToExport.length} profile(s)!`
      )
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label={pick(
        'Normas, Perfil Institucional, Insígnias e Capa',
        'Standards, Institutional Profile, Insignia & Cover'
      )}
    >
      <div
        className="w-full max-w-5xl rounded-xl border shadow-2xl overflow-hidden flex flex-col max-h-[92vh]"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-strong)',
          color: 'var(--text-ink)',
        }}
      >
        {/* Header */}
        <div
          className="flex items-center justify-between px-5 py-3.5 border-b"
          style={{
            backgroundColor: 'var(--bg-elevated)',
            borderColor: 'var(--border-hairline)',
          }}
        >
          <div className="flex items-center gap-2">
            <Award className="w-4 h-4 text-[var(--accent-ink)]" />
            <h2 className="font-editorial-display text-base font-semibold">
              {pick(
                'Normas Académicas, Perfil Institucional, Insígnias & Capa',
                'Academic Standards, Institutional Profile, Insignia & Cover'
              )}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={pick('Fechar janela de perfil', 'Close profile modal')}
            className="p-1 rounded hover:bg-[var(--bg-surface)] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div
          className="flex flex-wrap items-center gap-1 px-5 pt-2 border-b text-sm"
          style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-elevated)' }}
        >
          {(
            [
              ['perfil', pick('1. Norma & Perfis', '1. Standard & Profiles')],
              ['insignias', pick('2. Capa & Insígnias', '2. Cover & Insignia')],
              ['paginacao', pick('3. Margens, Tipografia & Paginação', '3. Margins, Typography & Pagination')],
              ['metadados', pick('4. Dados Institucionais & Resumo', '4. Institutional Data & Abstract')],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className="px-3.5 py-2 font-medium border-b-2 cursor-pointer"
              style={{
                borderColor: tab === id ? 'var(--accent-ink)' : 'transparent',
                color: tab === id ? 'var(--accent-ink)' : 'var(--text-muted)',
              }}
            >
              {label}
            </button>
          ))}
        </div>

        {/* Body */}
        <div className="flex-1 min-h-0 overflow-y-auto p-5 text-sm">
          {feedback && (
            <div className="mb-3 px-3 py-2 rounded border text-sm flex items-center gap-2 bg-emerald-50 border-emerald-200 text-emerald-900">
              <Check className="w-4 h-4 shrink-0" />
              <span>{feedback}</span>
            </div>
          )}

          {tab === 'perfil' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="font-semibold text-sm">
                    {pick(
                      'Escolha uma Norma Base ou Crie um Perfil Reutilizável',
                      'Choose a Base Standard or Create a Reusable Profile'
                    )}
                  </h3>
                  <p className="text-[14px] text-[var(--text-muted)]">
                    {pick(
                      'APA 7.ª/6.ª, ABNT 2024/2011, NP ISO 690:2024, Revistas e perfis de Angola (UAN FCS/DGAP e UCAN ISUP JP II).',
                      'APA 7th/6th, ABNT 2024/2011, NP ISO 690:2024, Journals, and Angola profiles (UAN FCS/DGAP & UCAN ISUP JP II).'
                    )}
                  </p>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleCloneAsCustom(false)}
                    className="flex items-center gap-1 px-2.5 py-1.5 rounded border cursor-pointer hover:bg-[var(--bg-elevated)]"
                    style={{ borderColor: 'var(--border-hairline)' }}
                  >
                    <Copy className="w-3.5 h-3.5" /> {pick('Clonar Atual', 'Clone Current')}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleCloneAsCustom(true)}
                    className="flex items-center gap-1 px-2.5 py-1.5 rounded border cursor-pointer hover:bg-[var(--bg-elevated)]"
                    style={{ borderColor: 'var(--border-hairline)' }}
                  >
                    <Plus className="w-3.5 h-3.5" /> {pick('Novo do Zero', 'New from Scratch')}
                  </button>
                  <button
                    type="button"
                    onClick={handleExportJson}
                    className="flex items-center gap-1 px-2.5 py-1.5 rounded border cursor-pointer hover:bg-[var(--bg-elevated)]"
                    style={{ borderColor: 'var(--border-hairline)' }}
                  >
                    <Download className="w-3.5 h-3.5" /> {pick('Exportar JSON', 'Export JSON')}
                  </button>
                  <button
                    type="button"
                    onClick={handleExportCatalogPack}
                    title={pick(
                      'Exportar pacote completo (perfis personalizados, estilos e rubricas)',
                      'Export full catalog pack (custom profiles, styles, and rubrics)'
                    )}
                    className="flex items-center gap-1 px-2.5 py-1.5 rounded border cursor-pointer hover:bg-[var(--bg-elevated)]"
                    style={{ borderColor: 'var(--border-hairline)' }}
                  >
                    <Download className="w-3.5 h-3.5" /> {pick('Exportar Pacote', 'Export Pack')}
                  </button>
                  <button
                    type="button"
                    onClick={() => importJsonRef.current?.click()}
                    className="flex items-center gap-1 px-2.5 py-1.5 rounded border cursor-pointer hover:bg-[var(--bg-elevated)]"
                    style={{ borderColor: 'var(--border-hairline)' }}
                  >
                    <Upload className="w-3.5 h-3.5" /> {pick('Importar JSON', 'Import JSON')}
                  </button>
                  <input
                    ref={importJsonRef}
                    type="file"
                    accept=".json"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (!f) return;
                      f.text().then((txt) => {
                        const pack = parseImportedCatalogPackJson(txt);
                        if (!pack) {
                          setFeedback(
                            pick(
                              'Ficheiro JSON inválido. Use um .profile.json ou .catalog.json.',
                              'Invalid JSON file. Use a .profile.json or .catalog.json.'
                            )
                          );
                          return;
                        }
                        if (onImportCatalogPack) {
                          onImportCatalogPack(pack);
                        } else {
                          pack.profiles.forEach((p) => onSaveCustomProfile(p));
                        }
                        if (pack.profiles.length > 0) {
                          const first = pack.profiles[0];
                          onSelectProfile(first.id, first);
                          setDraftProfile(first);
                        }
                        setFeedback(
                          pick(
                            `Importado: ${pack.profiles.length} perfil(is)${pack.academicStyles?.length ? `, ${pack.academicStyles.length} estilo(s)` : ''}${pack.juryRubrics?.length ? `, ${pack.juryRubrics.length} critério(s) de rubrica` : ''}.`,
                            `Imported: ${pack.profiles.length} profile(s)${pack.academicStyles?.length ? `, ${pack.academicStyles.length} style(s)` : ''}${pack.juryRubrics?.length ? `, ${pack.juryRubrics.length} rubric criterion(a)` : ''}.`
                          )
                        );
                      });
                      e.target.value = '';
                    }}
                  />
                </div>
              </div>

              {/* Import Adjustments from Another Existing Profile */}
              {allProfiles.length > 1 && (
                <div
                  className="p-3 rounded-lg border flex flex-wrap items-end gap-2.5"
                  style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-elevated)' }}
                >
                  <div className="min-w-[200px] flex-1">
                    <label htmlFor="profile-import-source" className="block text-[14px] font-medium mb-1">
                      {pick('Importar ajustes de outro perfil', 'Import settings from another profile')}
                    </label>
                    <select
                      id="profile-import-source"
                      value={importSourceId}
                      onChange={(e) => setImportSourceId(e.target.value)}
                      className="w-full p-1.5 rounded border text-sm"
                      style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
                    >
                      {allProfiles
                        .filter((p) => p.id !== draftProfile.id)
                        .map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.shortName} {p.isBuiltIn ? `(${pick('Nativo', 'Built-in')})` : `(${pick('Meu', 'Custom')})`}
                          </option>
                        ))}
                    </select>
                  </div>
                  <div className="min-w-[190px]">
                    <label htmlFor="profile-import-scope" className="block text-[14px] font-medium mb-1">
                      {pick('Secção a importar', 'Section to import')}
                    </label>
                    <select
                      id="profile-import-scope"
                      value={importScope}
                      onChange={(e) => setImportScope(e.target.value as ProfileImportScope)}
                      className="w-full p-1.5 rounded border text-sm"
                      style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
                    >
                      <option value="all">{pick('Tudo (mantém o nome)', 'Everything (keeps name)')}</option>
                      <option value="cover">{pick('Capa, Insígnias & Sumário', 'Cover, Insignia & TOC')}</option>
                      <option value="titlePage">{pick('Folha de Rosto & Nota', 'Title Page & Note')}</option>
                      <option value="typography">{pick('Tipografia & Citações Longas', 'Typography & Block Quotes')}</option>
                      <option value="pagination">{pick('Margens & Paginação', 'Margins & Pagination')}</option>
                    </select>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const source = allProfiles.find((p) => p.id === importSourceId);
                      if (!source) return;
                      const merged = importProfileAdjustments(draftProfile, source, importScope);
                      setDraftProfile(merged);
                      setFeedback(
                        pick(
                          `Ajustes importados de "${source.shortName}". Clique em "Aplicar & Guardar" para confirmar.`,
                          `Settings imported from "${source.shortName}". Click "Apply & Save" to confirm.`
                        )
                      );
                    }}
                    className="px-3 py-1.5 rounded border text-sm font-medium cursor-pointer hover:bg-[var(--bg-surface)]"
                    style={{ borderColor: 'var(--border-strong)', backgroundColor: 'var(--accent-soft)', color: 'var(--accent-ink)' }}
                  >
                    {pick('Importar ajustes', 'Import settings')}
                  </button>
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {allProfiles.map((prof) => {
                  const selected = draftProfile.id === prof.id;
                  const isApa = prof.standardFamily === 'apa7' || prof.standardFamily === 'apa6';
                  const effectivePaper = selected
                    ? draftProfile.page.size
                    : isApa
                    ? apaPaperSizeOverride
                    : prof.page.size;
                  const limitParts: string[] = [];
                  if (!prof.cover.enabled) limitParts.push(pick('Sem capa', 'No cover'));
                  if (prof.limits?.bodyMaxWords) limitParts.push(`${pick('Corpo', 'Body')} ≤ ${prof.limits.bodyMaxWords}`);
                  if (prof.limits?.abstractMaxWords) limitParts.push(`${pick('Resumo', 'Abstract')} ≤ ${prof.limits.abstractMaxWords}`);
                  if (prof.limits?.maxReferences) limitParts.push(`Refs ≤ ${prof.limits.maxReferences}`);
                  const selectCard = () =>
                    setDraftProfile(
                      isApa
                        ? { ...prof, page: { ...prof.page, size: apaPaperSizeOverride } }
                        : prof
                    );
                  return (
                    <div
                      key={prof.id}
                      role="button"
                      tabIndex={0}
                      aria-pressed={selected}
                      onClick={selectCard}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          selectCard();
                        }
                      }}
                      className="p-3 rounded-lg border cursor-pointer transition-colors relative text-left"
                      style={{
                        backgroundColor: selected ? 'var(--bg-elevated)' : 'var(--bg-surface)',
                        borderColor: selected ? 'var(--accent-ink)' : 'var(--border-hairline)',
                        boxShadow: selected ? '0 0 0 1px var(--accent-ink)' : undefined,
                      }}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="font-semibold text-sm">{prof.name}</div>
                        {!prof.isBuiltIn && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onDeleteCustomProfile(prof.id);
                              if (draftProfile.id === prof.id) setDraftProfile(BUILT_IN_PROFILES[0]);
                            }}
                            title={pick('Eliminar perfil personalizado', 'Delete custom profile')}
                            aria-label={pick(`Eliminar ${prof.name}`, `Delete ${prof.name}`)}
                            className="p-0.5 text-[var(--danger-ink)] hover:opacity-80 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                      <div className="mt-1.5 text-[14px] text-[var(--text-muted)] space-y-0.5">
                        <div>
                          {pick('Papel', 'Paper')} {effectivePaper} · {pick('Margens', 'Margins')} {prof.page.marginTopCm}/{prof.page.marginLeftCm}/{prof.page.marginBottomCm}/{prof.page.marginRightCm} cm
                        </div>
                        <div>
                          {prof.typography.fontFamily} {prof.typography.fontSizePt}pt · {pick('Entrelinha', 'Line spacing')} {prof.typography.lineSpacing}
                        </div>
                        {limitParts.length > 0 && (
                          <div className="text-[13.5px] text-[var(--text-ink)] tabular-nums">
                            {limitParts.join(' · ')}
                          </div>
                        )}
                        <div className="text-[13px] text-[var(--text-subtle)] leading-snug pt-0.5">
                          <SourceTag src={prof.sourceRef} prefix={pick('Fonte: ', 'Source: ')} />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {(draftProfile.standardFamily === 'apa7' || draftProfile.standardFamily === 'apa6') && (
                <div
                  className="p-3 rounded-lg border flex flex-wrap items-center justify-between gap-2"
                  style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-elevated)' }}
                >
                  <div>
                    <div className="font-medium">
                      {pick('Papel nos perfis APA: A4 vs US Letter', 'APA profile paper size: A4 vs US Letter')}
                    </div>
                    <div className="text-[14px] text-[var(--text-muted)]">
                      {pick(
                        'A norma americana especifica Letter (21,59 × 27,94 cm); instituições lusófonas usam A4 (21,0 × 29,7 cm).',
                        'US APA specifies Letter (21.59 × 27.94 cm); European and Lusophone universities use A4 (21.0 × 29.7 cm).'
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {(['A4', 'Letter'] as const).map((sz) => {
                      const active = draftProfile.page.size === sz;
                      return (
                        <button
                          key={sz}
                          type="button"
                          onClick={() => {
                            setDraftProfile({
                              ...draftProfile,
                              page: { ...draftProfile.page, size: sz },
                            });
                            onChangeApaPaperSize?.(sz);
                          }}
                          className="px-2.5 py-1 rounded border text-sm font-medium cursor-pointer"
                          style={{
                            backgroundColor: active ? 'var(--accent-ink)' : 'var(--bg-surface)',
                            borderColor: active ? 'var(--accent-ink)' : 'var(--border-hairline)',
                            color: active ? '#FFFFFF' : 'var(--text-ink)',
                          }}
                        >
                          {sz === 'A4'
                            ? pick('A4 (21 × 29,7 cm)', 'A4 (21 × 29.7 cm)')
                            : pick('Letter (EUA)', 'US Letter')}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {!draftProfile.isBuiltIn && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t" style={{ borderColor: 'var(--border-hairline)' }}>
                  <div>
                    <label className="block font-medium mb-1">
                      {pick('Nome do Perfil Institucional', 'Institutional Profile Name')}
                    </label>
                    <input
                      type="text"
                      value={draftProfile.name}
                      onChange={(e) => setDraftProfile({ ...draftProfile, name: e.target.value })}
                      className="w-full p-2 rounded border"
                      style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-hairline)' }}
                    />
                  </div>
                  <div>
                    <label className="block font-medium mb-1">
                      {pick('Sigla / Nome Curto', 'Acronym / Short Name')}
                    </label>
                    <input
                      type="text"
                      value={draftProfile.shortName}
                      onChange={(e) => setDraftProfile({ ...draftProfile, shortName: e.target.value })}
                      className="w-full p-2 rounded border"
                      style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-hairline)' }}
                    />
                  </div>
                </div>
              )}

              {/* Optional Reference DOCX Template for OOXML Patcher */}
              <div className="p-3 rounded-lg border flex flex-wrap items-center justify-between gap-2" style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-elevated)' }}>
                <div>
                  <div className="font-medium">
                    {pick('Template Word Institucional (.docx) — Opcional', 'Institutional Word Template (.docx) — Optional')}
                  </div>
                  <div className="text-[14px] text-[var(--text-muted)]">
                    {draftProfile.templateDocxName
                      ? pick(
                          `Template ativo: ${draftProfile.templateDocxName} (será usado pelo Motor OpenXML Patcher)`,
                          `Active template: ${draftProfile.templateDocxName} (used by the OpenXML Patcher Engine)`
                        )
                      : pick(
                          'Pode anexar um modelo .docx da sua universidade com marcadores {{TITLE}}, {{AUTHOR}}, {{BODY}}.',
                          'Attach a university .docx template containing {{TITLE}}, {{AUTHOR}}, {{BODY}} placeholders.'
                        )}
                  </div>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => templateDocxRef.current?.click()}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded border cursor-pointer"
                    style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
                  >
                    <FileUp className="w-3.5 h-3.5" /> {pick('Anexar .docx', 'Attach .docx')}
                  </button>
                  {draftProfile.templateDocxBase64 && (
                    <button
                      type="button"
                      onClick={() =>
                        setDraftProfile({ ...draftProfile, templateDocxBase64: undefined, templateDocxName: undefined })
                      }
                      className="px-2.5 py-1.5 rounded border text-[var(--danger-ink)] cursor-pointer"
                      style={{ borderColor: 'var(--border-hairline)' }}
                    >
                      {pick('Remover', 'Remove')}
                    </button>
                  )}
                  <input
                    ref={templateDocxRef}
                    type="file"
                    accept=".docx"
                    className="hidden"
                    onChange={(e) => handleUploadDocxTemplate(e.target.files?.[0])}
                  />
                </div>
              </div>
            </div>
          )}

          {tab === 'insignias' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              <div className="lg:col-span-6 space-y-3">
                <label className="flex items-center gap-2 font-semibold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={draftProfile.cover.enabled}
                    onChange={(e) =>
                      setDraftProfile({
                        ...draftProfile,
                        cover: { ...draftProfile.cover, enabled: e.target.checked },
                      })
                    }
                  />
                  {pick(
                    'Incluir Capa Académica na Exportação & Vista Paginada',
                    'Include Academic Cover in Export & Paged Preview'
                  )}
                </label>

                <div className="grid grid-cols-2 gap-2">
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={draftProfile.cover.includeAbstract}
                      onChange={(e) =>
                        setDraftProfile({
                          ...draftProfile,
                          cover: { ...draftProfile.cover, includeAbstract: e.target.checked },
                        })
                      }
                    />
                    {pick('Incluir Resumo / Abstract', 'Include Abstract')}
                  </label>
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={draftProfile.cover.includeToc}
                      onChange={(e) =>
                        setDraftProfile({
                          ...draftProfile,
                          cover: { ...draftProfile.cover, includeToc: e.target.checked },
                        })
                      }
                    />
                    {pick('Incluir Sumário / Índice', 'Include Table of Contents')}
                  </label>
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={resolveIncludeTitlePage(draftProfile.cover)}
                      onChange={(e) =>
                        setDraftProfile({
                          ...draftProfile,
                          cover: { ...draftProfile.cover, includeTitlePage: e.target.checked },
                        })
                      }
                    />
                    {pick('Folha de Rosto', 'Title Page')}
                  </label>
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={draftProfile.cover.includeApprovalSheet}
                      onChange={(e) =>
                        setDraftProfile({
                          ...draftProfile,
                          cover: { ...draftProfile.cover, includeApprovalSheet: e.target.checked },
                        })
                      }
                    />
                    {pick('Folha de Aprovação', 'Approval Sheet')}
                  </label>
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={draftProfile.cover.includeListOfFigures}
                      onChange={(e) =>
                        setDraftProfile({
                          ...draftProfile,
                          cover: { ...draftProfile.cover, includeListOfFigures: e.target.checked },
                        })
                      }
                    />
                    {pick('Lista de Figuras / Tabelas', 'List of Figures / Tables')}
                  </label>
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(draftProfile.cover.includeListOfAcronyms)}
                      onChange={(e) =>
                        setDraftProfile({
                          ...draftProfile,
                          cover: { ...draftProfile.cover, includeListOfAcronyms: e.target.checked },
                        })
                      }
                    />
                    {pick('Lista de Abreviaturas e Siglas', 'List of Abbreviations and Acronyms')}
                  </label>
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(draftProfile.cover.includeListOfSymbols)}
                      onChange={(e) =>
                        setDraftProfile({
                          ...draftProfile,
                          cover: { ...draftProfile.cover, includeListOfSymbols: e.target.checked },
                        })
                      }
                    />
                    {pick('Lista de Símbolos', 'List of Symbols')}
                  </label>
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(draftProfile.cover.includeSpine)}
                      onChange={(e) =>
                        setDraftProfile({
                          ...draftProfile,
                          cover: { ...draftProfile.cover, includeSpine: e.target.checked },
                        })
                      }
                    />
                    {pick('Lombada (ABNT NBR 12225)', 'Spine (ABNT NBR 12225)')}
                  </label>
                </div>

                {/* TOC Label Choice (Sumário vs Índice) */}
                {draftProfile.cover.includeToc && (
                  <div className="p-3 rounded-lg border flex flex-wrap items-center justify-between gap-2.5" style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-elevated)' }}>
                    <label htmlFor="profile-toc-label" className="text-[14px] font-medium">
                      {pick('Título do Sumário no documento', 'TOC heading label in document')}
                    </label>
                    <select
                      id="profile-toc-label"
                      value={draftProfile.cover.tocLabel || 'Sumário'}
                      onChange={(e) =>
                        setDraftProfile({
                          ...draftProfile,
                          cover: { ...draftProfile.cover, tocLabel: e.target.value as TocLabelOption },
                        })
                      }
                      className="p-1.5 rounded border text-sm min-w-[170px]"
                      style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
                    >
                      <option value="Sumário">Sumário</option>
                      <option value="Índice">Índice</option>
                      <option value="Índice Geral">Índice Geral</option>
                    </select>
                  </div>
                )}

                {/* Title Page & Explanatory Note Fine Controls */}
                {resolveIncludeTitlePage(draftProfile.cover) && (() => {
                  const noteLayout = resolveTitlePageNoteLayout(draftProfile);
                  const notePreview = buildTitlePageNoteText(draftMeta);
                  return (
                    <div
                      className="p-3 rounded-lg border space-y-2.5"
                      style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-elevated)' }}
                    >
                      <div className="font-semibold">
                        {pick('Folha de Rosto & Nota Explicativa', 'Title Page & Explanatory Note')}
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <div>
                          <label htmlFor="note-align" className="block text-[14px] font-medium mb-1">
                            {pick('Posição da Nota Explicativa', 'Note Placement')}
                          </label>
                          <select
                            id="note-align"
                            value={noteLayout.align}
                            onChange={(e) => {
                              const nextAlign = e.target.value as TitlePageNoteAlign;
                              setDraftProfile({
                                ...draftProfile,
                                cover: {
                                  ...draftProfile.cover,
                                  titlePageNoteAlign: nextAlign,
                                  titlePageNoteIndentCm: nextAlign === 'right' ? (draftProfile.cover.titlePageNoteIndentCm ?? 7.5) : 0,
                                },
                              });
                            }}
                            className="w-full p-1.5 rounded border text-sm"
                            style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
                          >
                            <option value="right">{pick('Direita / Recuada (ABNT)', 'Right / Indented (ABNT)')}</option>
                            <option value="center">{pick('Centralizada', 'Centered')}</option>
                            <option value="left">{pick('Esquerda', 'Left')}</option>
                          </select>
                        </div>
                        <NumberStepper
                          id="note-width-pct"
                          label={pick('Largura do bloco', 'Block width')}
                          value={noteLayout.widthPct}
                          min={30}
                          max={100}
                          step={5}
                          unit="%"
                          onChange={(next) =>
                            setDraftProfile({
                              ...draftProfile,
                              cover: { ...draftProfile.cover, titlePageNoteWidthPct: next },
                            })
                          }
                        />
                        {noteLayout.align !== 'center' && (
                          <NumberStepper
                            id="note-indent-cm"
                            label={pick('Recuo esquerdo', 'Left indent')}
                            value={noteLayout.indentCm}
                            min={0}
                            max={12}
                            step={0.1}
                            unit="cm"
                            onChange={(next) =>
                              setDraftProfile({
                                ...draftProfile,
                                cover: { ...draftProfile.cover, titlePageNoteIndentCm: next },
                              })
                            }
                          />
                        )}
                        <NumberStepper
                          id="note-font-pt"
                          label={pick('Tamanho da letra', 'Font size')}
                          value={noteLayout.fontSizePt}
                          min={7}
                          max={20}
                          step={0.5}
                          unit="pt"
                          onChange={(next) =>
                            setDraftProfile({
                              ...draftProfile,
                              cover: { ...draftProfile.cover, titlePageNoteFontSizePt: next },
                            })
                          }
                        />
                        <NumberStepper
                          id="note-line-spacing"
                          label={pick('Entrelinha da nota', 'Note line spacing')}
                          value={noteLayout.lineSpacing}
                          min={0.9}
                          max={2.5}
                          step={0.05}
                          onChange={(next) =>
                            setDraftProfile({
                              ...draftProfile,
                              cover: { ...draftProfile.cover, titlePageNoteLineSpacing: next },
                            })
                          }
                        />
                      </div>
                      <div>
                        <label htmlFor="meta-nature-note" className="block text-[14px] font-medium mb-1">
                          {pick(
                            'Texto da Nota Explicativa (opcional — se vazio usa geração automática)',
                            'Nature Note Text (optional — auto-generated when empty)'
                          )}
                        </label>
                        <textarea
                          id="meta-nature-note"
                          rows={3}
                          value={draftMeta.natureNote || ''}
                          placeholder={notePreview}
                          onChange={(e) => setDraftMeta({ ...draftMeta, natureNote: e.target.value })}
                          className="w-full p-2 rounded border text-sm"
                          style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
                        />
                      </div>
                    </div>
                  );
                })()}

                {/* Insignia Uploads */}
                <div className="p-3 rounded-lg border space-y-3" style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-elevated)' }}>
                  <div className="font-semibold">
                    {pick('Insígnias Superiores (País e/ou Instituição)', 'Top Insignia (Country and/or Institution)')}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div>
                      <div className="text-[14px] font-medium mb-1">
                        {pick('Insígnia do País / República', 'Country / Republic Emblem')}
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        <label className="flex items-center gap-1 px-2 py-1 rounded border bg-[var(--bg-surface)] cursor-pointer text-[14px]" style={{ borderColor: 'var(--border-hairline)' }}>
                          <ImagePlus className="w-3.5 h-3.5" /> {pick('Carregar', 'Upload')}
                          <input
                            type="file"
                            accept="image/png,image/jpeg,image/svg+xml"
                            className="hidden"
                            onChange={(e) => handleUploadImage(e.target.files?.[0], 'countryInsigniaDataUrl')}
                          />
                        </label>
                        <button
                          type="button"
                          onClick={() =>
                            setDraftProfile({
                              ...draftProfile,
                              cover: { ...draftProfile.cover, countryInsigniaDataUrl: PRESET_INSIGNIA_SVGS.nationalEmblem },
                            })
                          }
                          className="px-2 py-1 rounded border text-[14px] cursor-pointer"
                          style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-surface)' }}
                        >
                          {pick('Emblema padrão', 'Default emblem')}
                        </button>
                        {draftProfile.cover.countryInsigniaDataUrl && (
                          <button
                            type="button"
                            onClick={() =>
                              setDraftProfile({
                                ...draftProfile,
                                cover: { ...draftProfile.cover, countryInsigniaDataUrl: undefined },
                              })
                            }
                            className="px-2 py-1 rounded border text-[14px] text-[var(--danger-ink)] cursor-pointer"
                            style={{ borderColor: 'var(--border-hairline)' }}
                          >
                            {pick('Limpar', 'Clear')}
                          </button>
                        )}
                      </div>
                    </div>

                    <div>
                      <div className="text-[14px] font-medium mb-1">
                        {pick('Brasão / Logótipo da Instituição', 'Institution Crest / Logo')}
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        <label className="flex items-center gap-1 px-2 py-1 rounded border bg-[var(--bg-surface)] cursor-pointer text-[14px]" style={{ borderColor: 'var(--border-hairline)' }}>
                          <ImagePlus className="w-3.5 h-3.5" /> {pick('Carregar', 'Upload')}
                          <input
                            type="file"
                            accept="image/png,image/jpeg,image/svg+xml"
                            className="hidden"
                            onChange={(e) => handleUploadImage(e.target.files?.[0], 'institutionInsigniaDataUrl')}
                          />
                        </label>
                        <button
                          type="button"
                          onClick={() =>
                            setDraftProfile({
                              ...draftProfile,
                              cover: { ...draftProfile.cover, institutionInsigniaDataUrl: PRESET_INSIGNIA_SVGS.universitySeal },
                            })
                          }
                          className="px-2 py-1 rounded border text-[14px] cursor-pointer"
                          style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-surface)' }}
                        >
                          {pick('Selo padrão', 'Default seal')}
                        </button>
                        {draftProfile.cover.institutionInsigniaDataUrl && (
                          <button
                            type="button"
                            onClick={() =>
                              setDraftProfile({
                                ...draftProfile,
                                cover: { ...draftProfile.cover, institutionInsigniaDataUrl: undefined },
                              })
                            }
                            className="px-2 py-1 rounded border text-[14px] text-[var(--danger-ink)] cursor-pointer"
                            style={{ borderColor: 'var(--border-hairline)' }}
                          >
                            {pick('Limpar', 'Clear')}
                          </button>
                        )}
                      </div>
                    </div>
                  </div>

                  {(() => {
                    const insigCfg = resolveInsigniaConfig(draftProfile.cover);
                    const headerCfg = resolveCoverHeaderConfig(draftProfile, draftMeta);
                    return (
                      <div className="space-y-2.5">
                        <div>
                          <label htmlFor="profile-insignia-layout" className="block text-[14px] font-medium mb-1">
                            {pick('Posição Relativa Superior', 'Top Relative Placement')}
                          </label>
                          <select
                            id="profile-insignia-layout"
                            value={draftProfile.cover.insigniaLayout}
                            onChange={(e) =>
                              setDraftProfile({
                                ...draftProfile,
                                cover: { ...draftProfile.cover, insigniaLayout: e.target.value as InsigniaLayout },
                              })
                            }
                            className="w-full p-1.5 rounded border text-sm"
                            style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
                          >
                            <option value="stacked-center">
                              {pick('Empilhadas ao Centro (País → Instituição)', 'Stacked Center (Country → Institution)')}
                            </option>
                            <option value="national-center-inst-left">
                              {pick('Nacional ao Centro + Instituição à Esquerda (com texto)', 'National Center + Institution Left (with text)')}
                            </option>
                            <option value="split-top">
                              {pick('Topo Dividido (País Esq. · Instituição Dir.)', 'Split Top (Country Left · Institution Right)')}
                            </option>
                            <option value="left-header">
                              {pick('Cabeçalho Esquerdo (Insígnia + Texto)', 'Left Header (Crest + Text)')}
                            </option>
                          </select>
                        </div>

                        <div className="grid grid-cols-3 gap-2">
                          <NumberStepper
                            id="insig-country-height"
                            label={pick('País', 'Country')}
                            value={insigCfg.countryHeightCm}
                            min={0.6}
                            max={6}
                            step={0.1}
                            unit="cm"
                            onChange={(next) =>
                              setDraftProfile({
                                ...draftProfile,
                                cover: {
                                  ...draftProfile.cover,
                                  countryInsigniaHeightCm: next,
                                },
                              })
                            }
                          />
                          <NumberStepper
                            id="insig-inst-height"
                            label={pick('Instituição', 'Institution')}
                            value={insigCfg.institutionHeightCm}
                            min={0.6}
                            max={6}
                            step={0.1}
                            unit="cm"
                            onChange={(next) =>
                              setDraftProfile({
                                ...draftProfile,
                                cover: {
                                  ...draftProfile.cover,
                                  institutionInsigniaHeightCm: next,
                                },
                              })
                            }
                          />
                          <NumberStepper
                            id="insig-gap"
                            label={pick('Espaço', 'Gap')}
                            value={insigCfg.gapCm}
                            min={0}
                            max={3}
                            step={0.05}
                            unit="cm"
                            onChange={(next) =>
                              setDraftProfile({
                                ...draftProfile,
                                cover: { ...draftProfile.cover, insigniaGapCm: next },
                              })
                            }
                          />
                        </div>

                        <div
                          className="p-2.5 rounded-lg border space-y-2"
                          style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-surface)' }}
                        >
                          <div className="font-semibold text-[14px]">
                            {pick('Cabeçalho da Capa & Autor', 'Cover Header & Author')}
                          </div>
                          <div className="grid grid-cols-2 gap-2">
                            <NumberStepper
                              id="header-top-offset"
                              label={pick('Topo', 'Top')}
                              value={headerCfg.topOffsetCm}
                              min={0}
                              max={6}
                              step={0.1}
                              unit="cm"
                              onChange={(next) =>
                                setDraftProfile({
                                  ...draftProfile,
                                  cover: { ...draftProfile.cover, headerTopOffsetCm: next },
                                })
                              }
                            />
                            <NumberStepper
                              id="header-font-pt"
                              label={pick('Letra', 'Font')}
                              value={headerCfg.fontSizePt}
                              min={8}
                              max={24}
                              step={0.5}
                              unit="pt"
                              onChange={(next) =>
                                setDraftProfile({
                                  ...draftProfile,
                                  cover: { ...draftProfile.cover, headerFontSizePt: next },
                                })
                              }
                            />
                            <NumberStepper
                              id="header-line-spacing"
                              label={pick('Entrelinha', 'Spacing')}
                              value={headerCfg.lineSpacing}
                              min={0.9}
                              max={2.5}
                              step={0.05}
                              onChange={(next) =>
                                setDraftProfile({
                                  ...draftProfile,
                                  cover: { ...draftProfile.cover, headerLineSpacing: next },
                                })
                              }
                            />
                            <NumberStepper
                              id="header-max-lines"
                              label={pick('Máx. linhas', 'Max lines')}
                              value={headerCfg.maxLines}
                              min={1}
                              max={8}
                              step={1}
                              onChange={(next) =>
                                setDraftProfile({
                                  ...draftProfile,
                                  cover: { ...draftProfile.cover, headerMaxLines: next },
                                })
                              }
                            />
                          </div>

                          <div className="grid grid-cols-2 gap-2 items-end">
                            <div>
                              <label htmlFor="header-align" className="block text-[14px] font-medium mb-1">
                                {pick('Alinhamento', 'Alignment')}
                              </label>
                              <select
                                id="header-align"
                                value={headerCfg.align}
                                onChange={(e) =>
                                  setDraftProfile({
                                    ...draftProfile,
                                    cover: {
                                      ...draftProfile.cover,
                                      headerAlign: e.target.value as 'center' | 'left' | 'right',
                                    },
                                  })
                                }
                                className="w-full p-1.5 rounded border text-sm"
                                style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-hairline)' }}
                              >
                                <option value="center">{pick('Centralizado', 'Centered')}</option>
                                <option value="left">{pick('Esquerda', 'Left')}</option>
                                <option value="right">{pick('Direita', 'Right')}</option>
                              </select>
                            </div>
                            <label className="flex items-center gap-1.5 cursor-pointer pb-2 text-[14px]">
                              <input
                                type="checkbox"
                                checked={headerCfg.uppercase}
                                onChange={(e) =>
                                  setDraftProfile({
                                    ...draftProfile,
                                    cover: { ...draftProfile.cover, headerUppercase: e.target.checked },
                                  })
                                }
                              />
                              {pick('Maiúsculas', 'Uppercase')}
                            </label>
                          </div>

                          <div>
                            <label htmlFor="header-custom-lines" className="block text-[13.5px] font-medium mb-1">
                              {pick(
                                'Linhas do cabeçalho (opcional — 1 por linha)',
                                'Custom header lines (optional — 1 per line)'
                              )}
                            </label>
                            <textarea
                              id="header-custom-lines"
                              rows={3}
                              value={draftProfile.cover.headerCustomLines || ''}
                              placeholder={[draftMeta.institution, draftMeta.faculty, draftMeta.department, draftMeta.course]
                                .filter(Boolean)
                                .join('\n')}
                              onChange={(e) =>
                                setDraftProfile({
                                  ...draftProfile,
                                  cover: { ...draftProfile.cover, headerCustomLines: e.target.value },
                                })
                              }
                              className="w-full p-1.5 rounded border text-sm"
                              style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-hairline)' }}
                            />
                          </div>

                          <div className="grid grid-cols-2 gap-2 items-end pt-1 border-t" style={{ borderColor: 'var(--border-hairline)' }}>
                            <label className="flex items-center gap-1.5 cursor-pointer pb-2 text-[14px]">
                              <input
                                type="checkbox"
                                checked={headerCfg.showAuthorOnCover}
                                onChange={(e) =>
                                  setDraftProfile({
                                    ...draftProfile,
                                    cover: { ...draftProfile.cover, showAuthorOnCover: e.target.checked },
                                  })
                                }
                              />
                              {pick('Mostrar autor na capa', 'Show author on cover')}
                            </label>
                            {headerCfg.showAuthorOnCover && (
                              <NumberStepper
                                id="cover-author-font-pt"
                                label={pick('Tam. autor', 'Author size')}
                                value={headerCfg.authorFontSizePt}
                                min={8}
                                max={24}
                                step={0.5}
                                unit="pt"
                                onChange={(next) =>
                                  setDraftProfile({
                                    ...draftProfile,
                                    cover: { ...draftProfile.cover, authorFontSizePt: next },
                                  })
                                }
                              />
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })()}
                </div>
              </div>

              {/* Live Cover Mini-Preview */}
              <div className="lg:col-span-6 flex justify-center">
                {(() => {
                  const insigCfg = resolveInsigniaConfig(draftProfile.cover);
                  const headerCfg = resolveCoverHeaderConfig(draftProfile, draftMeta);
                  const previewScale = 0.5;
                  const alignCls =
                    headerCfg.align === 'left'
                      ? 'text-left'
                      : headerCfg.align === 'right'
                      ? 'text-right'
                      : 'text-center';
                  const headerBlock = headerCfg.lines.length > 0 && (
                    <div
                      className={`${alignCls} ${headerCfg.uppercase ? 'uppercase' : ''}`}
                      style={{
                        fontSize: `${Math.max(9, Math.round(headerCfg.fontSizePt * 0.9))}px`,
                        lineHeight: headerCfg.lineSpacing,
                      }}
                    >
                      {headerCfg.lines.map((line, idx) => (
                        <div key={idx} className={idx === 0 ? 'font-bold tracking-wide' : 'font-normal text-slate-700'}>
                          {line}
                        </div>
                      ))}
                    </div>
                  );

                  return (
                    <div
                      className="w-full max-w-[340px] aspect-[210/297] bg-white text-slate-900 border border-slate-300 shadow-md p-6 flex flex-col justify-between text-center"
                      style={{ fontFamily: draftProfile.typography.fontFamily }}
                    >
                      <div style={{ marginTop: `${Math.min(2.2, headerCfg.topOffsetCm * previewScale)}cm` }}>
                        {draftProfile.cover.insigniaLayout === 'national-center-inst-left' ? (
                          <div className="space-y-2 mb-3">
                            {draftProfile.cover.countryInsigniaDataUrl && (
                              <div className="flex justify-center">
                                <img
                                  src={draftProfile.cover.countryInsigniaDataUrl}
                                  alt={pick('Insígnia do País', 'Country Emblem')}
                                  style={{ height: `${Math.max(18, Math.round(insigCfg.countryHeightCm * 20))}px` }}
                                  className="w-auto object-contain"
                                />
                              </div>
                            )}
                            <div
                              className="flex items-center"
                              style={{ gap: `${Math.max(4, Math.round(insigCfg.gapCm * 18))}px` }}
                            >
                              {draftProfile.cover.institutionInsigniaDataUrl && (
                                <img
                                  src={draftProfile.cover.institutionInsigniaDataUrl}
                                  alt={pick('Insígnia Institucional', 'Institutional Crest')}
                                  style={{ height: `${Math.max(18, Math.round(insigCfg.institutionHeightCm * 20))}px` }}
                                  className="w-auto object-contain shrink-0"
                                />
                              )}
                              <div className="flex-1 min-w-0">{headerBlock}</div>
                            </div>
                          </div>
                        ) : (
                          <>
                            {(draftProfile.cover.countryInsigniaDataUrl || draftProfile.cover.institutionInsigniaDataUrl) && (
                              <div
                                className={`mb-2.5 ${
                                  draftProfile.cover.insigniaLayout === 'split-top'
                                    ? 'flex items-center justify-between'
                                    : draftProfile.cover.insigniaLayout === 'left-header'
                                    ? 'flex items-center'
                                    : 'flex flex-col items-center'
                                }`}
                                style={{ gap: `${Math.max(4, Math.round(insigCfg.gapCm * 16))}px` }}
                              >
                                {draftProfile.cover.countryInsigniaDataUrl && (
                                  <img
                                    src={draftProfile.cover.countryInsigniaDataUrl}
                                    alt={pick('Insígnia do País', 'Country Emblem')}
                                    style={{ height: `${Math.max(18, Math.round(insigCfg.countryHeightCm * 20))}px` }}
                                    className="w-auto object-contain shrink-0"
                                  />
                                )}
                                {draftProfile.cover.institutionInsigniaDataUrl && (
                                  <img
                                    src={draftProfile.cover.institutionInsigniaDataUrl}
                                    alt={pick('Insígnia Institucional', 'Institutional Crest')}
                                    style={{ height: `${Math.max(18, Math.round(insigCfg.institutionHeightCm * 20))}px` }}
                                    className="w-auto object-contain shrink-0"
                                  />
                                )}
                                {draftProfile.cover.insigniaLayout === 'left-header' && (
                                  <div className="flex-1 min-w-0">{headerBlock}</div>
                                )}
                              </div>
                            )}
                            {draftProfile.cover.insigniaLayout !== 'left-header' && headerBlock}
                          </>
                        )}
                      </div>

                      <div className="my-auto px-2">
                        <div className="text-sm font-bold leading-snug">
                          {docTitle || pick('Título do Trabalho', 'Document Title')}
                        </div>
                        {headerCfg.showAuthorOnCover && (
                          <div
                            className="text-slate-800 font-medium mt-3"
                            style={{ fontSize: `${Math.max(10, Math.round(headerCfg.authorFontSizePt * 0.95))}px` }}
                          >
                            {resolveCoverAuthorDisplay(draftAuthor, pick('Autor(a)', 'Author'))}
                          </div>
                        )}
                        {draftMeta.course && (
                          <div className="text-[12px] text-slate-500 mt-1">{draftMeta.course}</div>
                        )}
                        {draftMeta.advisor && (
                          <div className="text-[12px] text-slate-500 mt-0.5">
                            {pick('Orientação:', 'Advisor:')} {draftMeta.advisor}
                          </div>
                        )}
                      </div>

                      <div className="text-[12.5px] text-slate-700">
                        {[draftMeta.city, draftMeta.country, draftMeta.year].filter(Boolean).join(' · ')}
                      </div>
                    </div>
                  );
                })()}
              </div>
            </div>
          )}

          {tab === 'paginacao' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="p-3.5 rounded-lg border space-y-2.5" style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-elevated)' }}>
                <div className="font-semibold">
                  {pick('Dimensões da Página & Margens (cm)', 'Page Size & Margins (cm)')}
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block mb-1">{pick('Tamanho do Papel', 'Paper Size')}</label>
                    <select
                      value={draftProfile.page.size}
                      onChange={(e) =>
                        setDraftProfile({
                          ...draftProfile,
                          page: { ...draftProfile.page, size: e.target.value as 'A4' | 'Letter' },
                        })
                      }
                      className="w-full p-1.5 rounded border"
                      style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
                    >
                      <option value="A4">{pick('A4 (21,0 × 29,7 cm)', 'A4 (21.0 × 29.7 cm)')}</option>
                      <option value="Letter">{pick('US Letter (21,59 × 27,94 cm — APA)', 'US Letter (21.59 × 27.94 cm — APA)')}</option>
                    </select>
                  </div>
                  <div>
                    <label className="block mb-1">{pick('Tipo de letra', 'Font Family')}</label>
                    <select
                      value={draftProfile.typography.fontFamily}
                      onChange={(e) =>
                        setDraftProfile({
                          ...draftProfile,
                          typography: {
                            ...draftProfile.typography,
                            fontFamily: e.target.value,
                            headingFontFamily: e.target.value,
                          },
                        })
                      }
                      className="w-full p-1.5 rounded border"
                      style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
                    >
                      <option value="Times New Roman">Times New Roman (APA / NP / ABNT)</option>
                      <option value="Calibri">Calibri (APA 7)</option>
                      <option value="Arial">Arial (APA 7 / ABNT)</option>
                      <option value="Georgia">Georgia (APA 7)</option>
                    </select>
                  </div>
                </div>
                <div className="grid grid-cols-4 gap-2">
                  {(
                    [
                      ['marginTopCm', pick('Superior', 'Top')],
                      ['marginBottomCm', pick('Inferior', 'Bottom')],
                      ['marginLeftCm', pick('Esquerda', 'Left')],
                      ['marginRightCm', pick('Direita', 'Right')],
                    ] as const
                  ).map(([key, label]) => (
                    <div key={key}>
                      <label className="block text-[14px] mb-1">{label}</label>
                      <input
                        type="number"
                        step="0.1"
                        min="1"
                        max="5"
                        value={draftProfile.page[key]}
                        onChange={(e) =>
                          setDraftProfile({
                            ...draftProfile,
                            page: { ...draftProfile.page, [key]: Number(e.target.value) || 2.54 },
                          })
                        }
                        className="w-full p-1.5 rounded border"
                        style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
                      />
                    </div>
                  ))}
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className="block text-[14px] mb-1">{pick('Corpo (pt)', 'Body (pt)')}</label>
                    <input
                      type="number"
                      min="6"
                      max="48"
                      step="0.5"
                      value={draftProfile.typography.fontSizePt}
                      onChange={(e) =>
                        setDraftProfile({
                          ...draftProfile,
                          typography: { ...draftProfile.typography, fontSizePt: Number(e.target.value) || 12 },
                        })
                      }
                      className="w-full p-1.5 rounded border"
                      style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
                    />
                  </div>
                  <div>
                    <label className="block text-[14px] mb-1">{pick('Entrelinha', 'Line Spacing')}</label>
                    <select
                      value={draftProfile.typography.lineSpacing}
                      onChange={(e) =>
                        setDraftProfile({
                          ...draftProfile,
                          typography: { ...draftProfile.typography, lineSpacing: Number(e.target.value) as any },
                        })
                      }
                      className="w-full p-1.5 rounded border"
                      style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
                    >
                      <option value={1.0}>{pick('1.0 (Simples)', '1.0 (Single)')}</option>
                      <option value={1.15}>1.15</option>
                      <option value={1.5}>1.5 (ABNT / NP)</option>
                      <option value={2.0}>{pick('2.0 (Duplo — APA)', '2.0 (Double — APA)')}</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[14px] mb-1">{pick('Recuo 1.ª Linha (cm)', '1st Line Indent (cm)')}</label>
                    <input
                      type="number"
                      step="0.05"
                      min="0"
                      max="3"
                      value={draftProfile.typography.firstLineIndentCm}
                      onChange={(e) =>
                        setDraftProfile({
                          ...draftProfile,
                          typography: { ...draftProfile.typography, firstLineIndentCm: Number(e.target.value) || 0 },
                        })
                      }
                      className="w-full p-1.5 rounded border"
                      style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
                    />
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-2 pt-1">
                  <div>
                    <label className="block text-[14px] mb-1">H1 (pt)</label>
                    <input
                      type="number"
                      min="6"
                      max="48"
                      step="0.5"
                      value={draftProfile.typography.h1SizePt ?? draftProfile.typography.fontSizePt + 2}
                      onChange={(e) =>
                        setDraftProfile({
                          ...draftProfile,
                          typography: { ...draftProfile.typography, h1SizePt: Number(e.target.value) || 14 },
                        })
                      }
                      className="w-full p-1.5 rounded border"
                      style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
                    />
                  </div>
                  <div>
                    <label className="block text-[14px] mb-1">H2 (pt)</label>
                    <input
                      type="number"
                      min="6"
                      max="48"
                      step="0.5"
                      value={draftProfile.typography.h2SizePt ?? draftProfile.typography.fontSizePt}
                      onChange={(e) =>
                        setDraftProfile({
                          ...draftProfile,
                          typography: { ...draftProfile.typography, h2SizePt: Number(e.target.value) || 12 },
                        })
                      }
                      className="w-full p-1.5 rounded border"
                      style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
                    />
                  </div>
                  <div>
                    <label className="block text-[14px] mb-1">{pick('Notas (pt)', 'Notes (pt)')}</label>
                    <input
                      type="number"
                      min="6"
                      max="20"
                      step="0.5"
                      value={draftProfile.typography.footnoteSizePt ?? Math.max(9, draftProfile.typography.fontSizePt - 2)}
                      onChange={(e) =>
                        setDraftProfile({
                          ...draftProfile,
                          typography: { ...draftProfile.typography, footnoteSizePt: Number(e.target.value) || 10 },
                        })
                      }
                      className="w-full p-1.5 rounded border"
                      style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
                    />
                  </div>
                </div>

                {/* Unified Long Quotes (+3 lines) Card */}
                {(() => {
                  const qStyle = resolveLongQuoteStyle(draftProfile.typography);
                  const updateQuote = (patch: Partial<InstitutionProfile['typography']>) =>
                    setDraftProfile({
                      ...draftProfile,
                      typography: {
                        ...draftProfile.typography,
                        longQuoteCustomized: true,
                        ...patch,
                      },
                    });
                  return (
                    <div
                      className="mt-2 p-3 rounded-lg border space-y-2.5"
                      style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-surface)' }}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="font-semibold text-[14px]">
                          {pick('Citações Longas (+3 linhas)', 'Block Quotes (+3 lines)')}
                        </div>
                        <span className="text-[12.5px] text-[var(--text-muted)]">
                          {pick('Aplicado na Vista Paginada e DOCX', 'Applied in Paged Preview & DOCX')}
                        </span>
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                        <NumberStepper
                          id="quote-size-pt"
                          label={pick('Tamanho', 'Size')}
                          value={qStyle.sizePt}
                          min={6}
                          max={24}
                          step={0.5}
                          unit="pt"
                          onChange={(next) => updateQuote({ longQuoteSizePt: next })}
                        />
                        <NumberStepper
                          id="quote-indent-left"
                          label={pick('Recuo Esq.', 'Left Indent')}
                          value={qStyle.indentCm}
                          min={0}
                          max={8}
                          step={0.1}
                          unit="cm"
                          onChange={(next) => updateQuote({ longQuoteIndentCm: next })}
                        />
                        <NumberStepper
                          id="quote-indent-right"
                          label={pick('Recuo Dir.', 'Right Indent')}
                          value={qStyle.rightIndentCm}
                          min={0}
                          max={6}
                          step={0.1}
                          unit="cm"
                          onChange={(next) => updateQuote({ longQuoteRightIndentCm: next })}
                        />
                        <NumberStepper
                          id="quote-line-spacing"
                          label={pick('Entrelinha', 'Line Spacing')}
                          value={qStyle.lineSpacing}
                          min={0.9}
                          max={2.5}
                          step={0.05}
                          onChange={(next) => updateQuote({ longQuoteLineSpacing: next })}
                        />
                        <NumberStepper
                          id="quote-space-before"
                          label={pick('Antes', 'Space Before')}
                          value={qStyle.spaceBeforePt}
                          min={0}
                          max={36}
                          step={1}
                          unit="pt"
                          onChange={(next) => updateQuote({ longQuoteSpaceBeforePt: next })}
                        />
                        <NumberStepper
                          id="quote-space-after"
                          label={pick('Depois', 'Space After')}
                          value={qStyle.spaceAfterPt}
                          min={0}
                          max={36}
                          step={1}
                          unit="pt"
                          onChange={(next) => updateQuote({ longQuoteSpaceAfterPt: next })}
                        />
                      </div>
                      <div>
                        <label htmlFor="quote-align" className="block text-[14px] font-medium mb-1">
                          {pick('Alinhamento', 'Alignment')}
                        </label>
                        <select
                          id="quote-align"
                          value={qStyle.align}
                          onChange={(e) =>
                            updateQuote({ longQuoteAlign: e.target.value as InstitutionProfile['typography']['longQuoteAlign'] })
                          }
                          className="w-full p-1.5 rounded border text-sm"
                          style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-hairline)' }}
                        >
                          <option value="justify">{pick('Justificado (ABNT / NP)', 'Justified (ABNT / NP)')}</option>
                          <option value="left">{pick('Alinhado à esquerda (APA)', 'Left aligned (APA)')}</option>
                          <option value="center">{pick('Centralizado', 'Centered')}</option>
                          <option value="right">{pick('Alinhado à direita', 'Right aligned')}</option>
                        </select>
                      </div>
                    </div>
                  );
                })()}
              </div>

              <div className="p-3.5 rounded-lg border space-y-2.5" style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-elevated)' }}>
                <div className="font-semibold">
                  {pick('Paginação, Cabeçalhos Correntes & Quebras', 'Pagination, Running Heads & Breaks')}
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[14px] mb-1">
                      {pick('Posição do N.º de Página', 'Page Number Position')}
                    </label>
                    <select
                      value={draftProfile.pagination.numberPosition}
                      onChange={(e) =>
                        setDraftProfile({
                          ...draftProfile,
                          pagination: { ...draftProfile.pagination, numberPosition: e.target.value as PageNumberPosition },
                        })
                      }
                      className="w-full p-1.5 rounded border"
                      style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
                    >
                      <option value="top-right">{pick('Superior Direito (APA / ABNT)', 'Top Right (APA / ABNT)')}</option>
                      <option value="bottom-right">{pick('Inferior Direito', 'Bottom Right')}</option>
                      <option value="bottom-center">{pick('Inferior Centrado', 'Bottom Center')}</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[14px] mb-1">
                      {pick('Numeração Pré-Textual', 'Front-Matter Numbering')}
                    </label>
                    <select
                      value={draftProfile.pagination.preTextualNumbering}
                      onChange={(e) =>
                        setDraftProfile({
                          ...draftProfile,
                          pagination: { ...draftProfile.pagination, preTextualNumbering: e.target.value as PreTextualNumbering },
                        })
                      }
                      className="w-full p-1.5 rounded border"
                      style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
                    >
                      <option value="arabic-continuous">{pick('Arábica Contínua (APA)', 'Continuous Arabic (APA)')}</option>
                      <option value="roman-lower">{pick('Romana Minúscula (i, ii, iii)', 'Lowercase Roman (i, ii, iii)')}</option>
                      <option value="none">{pick('Oculta nos pré-textuais (ABNT)', 'Hidden in front matter (ABNT)')}</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-[14px] mb-1">
                    {pick('Cabeçalho Corrente (Running Head)', 'Running Head')}
                  </label>
                  <select
                    value={draftProfile.pagination.runningHeadMode}
                    onChange={(e) =>
                      setDraftProfile({
                        ...draftProfile,
                        pagination: { ...draftProfile.pagination, runningHeadMode: e.target.value as RunningHeadMode },
                      })
                    }
                    className="w-full p-1.5 rounded border"
                    style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
                  >
                    <option value="none">{pick('Sem cabeçalho de texto (APA 7 Estudante / ABNT)', 'No running header text (APA 7 Student / ABNT)')}</option>
                    <option value="apa7-professional">{pick('TÍTULO ABREVIADO (APA 7 Profissional)', 'SHORTENED TITLE (APA 7 Professional)')}</option>
                    <option value="apa6-prefix">{pick('Running head: TÍTULO ABREVIADO (APA 6 Capa)', 'Running head: SHORTENED TITLE (APA 6 Cover)')}</option>
                    <option value="section-title">{pick('Título do Trabalho nas Páginas de Corpo', 'Document Title on Body Pages')}</option>
                  </select>
                </div>

                <div className="space-y-1.5 pt-1">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={draftProfile.pagination.coverNumbered}
                      onChange={(e) =>
                        setDraftProfile({
                          ...draftProfile,
                          pagination: { ...draftProfile.pagination, coverNumbered: e.target.checked },
                        })
                      }
                    />
                    {pick('Mostrar número na página de Capa (exigido na APA 7)', 'Show page number on Cover page (required in APA 7)')}
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={draftProfile.headings.primarySectionNewPage}
                      onChange={(e) =>
                        setDraftProfile({
                          ...draftProfile,
                          headings: { ...draftProfile.headings, primarySectionNewPage: e.target.checked },
                        })
                      }
                    />
                    {pick('Iniciar cada secção/capítulo principal em nova página', 'Start each major section/chapter on a new page')}
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={draftProfile.pagination.keepHeadingsWithNext}
                      onChange={(e) =>
                        setDraftProfile({
                          ...draftProfile,
                          pagination: { ...draftProfile.pagination, keepHeadingsWithNext: e.target.checked },
                        })
                      }
                    />
                    {pick('Manter títulos ligados ao parágrafo seguinte (evitar títulos órfãos)', 'Keep headings attached to next paragraph (prevent orphan headings)')}
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(draftProfile.pagination.doubleSided)}
                      onChange={(e) =>
                        setDraftProfile({
                          ...draftProfile,
                          pagination: { ...draftProfile.pagination, doubleSided: e.target.checked },
                        })
                      }
                    />
                    {pick(
                      'Impressão frente e verso (margens espelhadas e página ímpar automática)',
                      'Double-sided printing (mirror margins & automatic odd-page starts)'
                    )}
                  </label>
                </div>
              </div>

              <div
                className="md:col-span-2 p-3.5 rounded-lg border space-y-2.5"
                style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-elevated)' }}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="font-semibold">
                    {pick('Limites de Submissão (Revista / Trabalho)', 'Submission Limits (Journal / Thesis)')}
                  </div>
                  <div className="text-[14px] text-[var(--text-muted)]">
                    {pick(
                      'Deixe em branco para não impor limite nessa métrica.',
                      'Leave blank to disable limit checks for that metric.'
                    )}
                  </div>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {(
                    [
                      ['bodyMaxWords', pick('Máx. palavras no corpo', 'Max body words'), '100', '50000'],
                      ['abstractMaxWords', pick('Máx. palavras no resumo', 'Max abstract words'), '50', '2000'],
                      ['titleMaxWords', pick('Máx. palavras no título', 'Max title words'), '3', '60'],
                      ['maxReferences', pick('Máx. referências citadas', 'Max cited references'), '1', '300'],
                    ] as const
                  ).map(([field, label, min, max]) => (
                    <div key={field}>
                      <label htmlFor={`limit-${field}`} className="block text-[14px] mb-1">
                        {label}
                      </label>
                      <input
                        id={`limit-${field}`}
                        type="number"
                        min={min}
                        max={max}
                        placeholder={pick('Sem limite', 'No limit')}
                        value={draftProfile.limits?.[field] ?? ''}
                        onChange={(e) => {
                          const raw = e.target.value.trim();
                          const parsed = raw === '' ? undefined : Math.max(1, Math.round(Number(raw) || 0));
                          setDraftProfile({
                            ...draftProfile,
                            limits: {
                              ...(draftProfile.limits || {}),
                              [field]: parsed,
                            },
                          });
                        }}
                        className="w-full p-1.5 rounded border"
                        style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
                      />
                    </div>
                  ))}
                </div>
                <label className="flex items-center gap-2 cursor-pointer pt-0.5">
                  <input
                    type="checkbox"
                    checked={Boolean(draftProfile.limits?.structuredAbstractRequired)}
                    onChange={(e) =>
                      setDraftProfile({
                        ...draftProfile,
                        limits: {
                          ...(draftProfile.limits || {}),
                          structuredAbstractRequired: e.target.checked,
                        },
                      })
                    }
                  />
                  <span>
                    {pick(
                      'Exigir resumo estruturado IMRaD (Objetivo, Método, Resultados, Conclusão)',
                      'Require structured IMRaD abstract (Objective, Method, Results, Conclusion)'
                    )}
                  </span>
                </label>
              </div>
            </div>
          )}

          {tab === 'metadados' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div className="md:col-span-2">
                <label htmlFor="meta-doc-author" className="block font-medium mb-1">
                  {pick('Autor(a) deste documento (exibido na Capa e Folha de Rosto)', 'Document Author (shown on Cover & Title Page)')}
                </label>
                <input
                  id="meta-doc-author"
                  type="text"
                  value={draftAuthor}
                  placeholder={pick('Ex.: Maria Silva', 'E.g., Maria Silva')}
                  onChange={(e) => setDraftAuthor(e.target.value)}
                  className="w-full p-2 rounded border"
                  style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-hairline)' }}
                />
              </div>
              <div>
                <label className="block font-medium mb-1">{pick('Instituição / Universidade', 'Institution / University')}</label>
                <input type="text" value={draftMeta.institution} onChange={(e) => setDraftMeta({ ...draftMeta, institution: e.target.value })} className="w-full p-2 rounded border" style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-hairline)' }} />
              </div>
              <div>
                <label className="block font-medium mb-1">{pick('Faculdade / Escola', 'Faculty / School')}</label>
                <input type="text" value={draftMeta.faculty} onChange={(e) => setDraftMeta({ ...draftMeta, faculty: e.target.value })} className="w-full p-2 rounded border" style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-hairline)' }} />
              </div>
              <div>
                <label className="block font-medium mb-1">{pick('Curso / Programa / Disciplina', 'Degree / Program / Course')}</label>
                <input type="text" value={draftMeta.course} onChange={(e) => setDraftMeta({ ...draftMeta, course: e.target.value })} className="w-full p-2 rounded border" style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-hairline)' }} />
              </div>
              <div>
                <label className="block font-medium mb-1">{pick('Orientador(a)', 'Advisor / Supervisor')}</label>
                <input type="text" value={draftMeta.advisor} onChange={(e) => setDraftMeta({ ...draftMeta, advisor: e.target.value })} className="w-full p-2 rounded border" style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-hairline)' }} />
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block font-medium mb-1">{pick('Cidade', 'City')}</label>
                  <input type="text" value={draftMeta.city} onChange={(e) => setDraftMeta({ ...draftMeta, city: e.target.value })} className="w-full p-2 rounded border" style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-hairline)' }} />
                </div>
                <div>
                  <label className="block font-medium mb-1">{pick('País', 'Country')}</label>
                  <input type="text" value={draftMeta.country} onChange={(e) => setDraftMeta({ ...draftMeta, country: e.target.value })} className="w-full p-2 rounded border" style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-hairline)' }} />
                </div>
                <div>
                  <label className="block font-medium mb-1">{pick('Ano', 'Year')}</label>
                  <input type="text" value={draftMeta.year} onChange={(e) => setDraftMeta({ ...draftMeta, year: e.target.value })} className="w-full p-2 rounded border" style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-hairline)' }} />
                </div>
              </div>
              <div>
                <label className="block font-medium mb-1">{pick('Running Head (Título Abreviado ≤ 50 car.)', 'Running Head (Short Title ≤ 50 chars)')}</label>
                <input type="text" maxLength={50} value={draftMeta.runningHeadShort} onChange={(e) => setDraftMeta({ ...draftMeta, runningHeadShort: e.target.value.toUpperCase() })} className="w-full p-2 rounded border" style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-hairline)' }} />
              </div>
              <div className="md:col-span-2">
                <label className="block font-medium mb-1">{pick('Palavras-chave (separadas por vírgula ou ponto e vírgula)', 'Keywords (comma or semicolon separated)')}</label>
                <input type="text" value={kwInput} onChange={(e) => setKwInput(e.target.value)} className="w-full p-2 rounded border" style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-hairline)' }} />
              </div>
              <div className="md:col-span-2">
                <label className="block font-medium mb-1">{pick('Resumo (Português)', 'Abstract (Portuguese)')}</label>
                <textarea rows={3} value={draftMeta.abstractPt} onChange={(e) => setDraftMeta({ ...draftMeta, abstractPt: e.target.value })} className="w-full p-2 rounded border" style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-hairline)' }} />
              </div>
              <div className="md:col-span-2">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                  <label htmlFor="meta-abstract-en" className="block font-medium">
                    {pick('Abstract (English — opcional)', 'Abstract (English — optional)')}
                  </label>
                  <button
                    type="button"
                    disabled={translatingAbstract || !draftMeta.abstractPt.trim()}
                    onClick={async () => {
                      const source = draftMeta.abstractPt.trim();
                      if (!source) return;
                      setTranslatingAbstract(true);
                      setTranslateError(null);
                      try {
                        const prefs = loadAiPreferences();
                        const activeProvider = resolveActiveProvider(prefs);
                        const activeModel = resolveActiveModel(prefs);
                        const res = await fetch('/api/ai/suggest', {
                          method: 'POST',
                          headers: { 'Content-Type': 'application/json' },
                          body: JSON.stringify({
                            action: 'translate-abstract',
                            text: source,
                            title: docTitle,
                            locale: uiLocale,
                            providerId: activeProvider.id,
                            model: activeModel,
                            baseUrl: activeProvider.baseUrl,
                            protocol: activeProvider.protocol,
                            apiKeyEnvVar: activeProvider.apiKeyEnvVar,
                            requiresKey: activeProvider.requiresKey,
                            isLocal: activeProvider.isLocal,
                          }),
                        });
                        const data = await res.json();
                        if (!res.ok || !data?.suggestion) {
                          setTranslateError(
                            data?.message ||
                              pick(
                                'Tradução automática indisponível sem IA ligada/configurada.',
                                'Auto-translation is unavailable without an active AI provider.'
                              )
                          );
                          return;
                        }
                        setDraftMeta((prev) => ({
                          ...prev,
                          abstractEn: String(data.suggestion).trim(),
                        }));
                        setFeedback(
                          pick(
                            'Resumo traduzido para inglês com sucesso. Reveja e clique em "Aplicar Norma & Perfil".',
                            'Abstract translated to English. Review and click "Apply Standard & Profile".'
                          )
                        );
                      } catch {
                        setTranslateError(
                          pick(
                            'Sem ligação ao servidor de IA. O editor continua 100% funcional offline.',
                            'Unable to reach the AI server. The editor continues working offline.'
                          )
                        );
                      } finally {
                        setTranslatingAbstract(false);
                      }
                    }}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded border text-[13.5px] font-medium cursor-pointer hover:bg-[var(--bg-surface)] disabled:opacity-50 disabled:cursor-not-allowed"
                    style={{
                      borderColor: 'var(--border-strong)',
                      backgroundColor: 'var(--accent-soft)',
                      color: 'var(--accent-ink)',
                    }}
                  >
                    <Languages className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>
                      {translatingAbstract
                        ? pick('A traduzir…', 'Translating…')
                        : pick('Traduzir resumo (PT → EN)', 'Translate abstract (PT → EN)')}
                    </span>
                  </button>
                </div>
                {translateError && (
                  <p className="text-[13px] text-[var(--danger-ink)] mb-1">{translateError}</p>
                )}
                <textarea
                  id="meta-abstract-en"
                  rows={3}
                  value={draftMeta.abstractEn}
                  onChange={(e) => setDraftMeta({ ...draftMeta, abstractEn: e.target.value })}
                  className="w-full p-2 rounded border"
                  style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-hairline)' }}
                />
              </div>

              {/* Optional Pre-textual Elements (ABNT NBR 14724) */}
              <div
                className="md:col-span-2 p-3.5 rounded-lg border space-y-3 mt-1"
                style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-hairline)' }}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="font-semibold text-sm">
                      {pick(
                        'Elementos Pré-textuais Opcionais (Dedicatória, Agradecimentos & Epígrafe)',
                        'Optional Front Matter (Dedication, Acknowledgments & Epigraph)'
                      )}
                    </h3>
                    <p className="text-[14px] text-[var(--text-muted)]">
                      {pick(
                        'Incluídos automaticamente antes do Resumo na Vista Paginada, DOCX e LaTeX quando preenchidos.',
                        'Included automatically before the Abstract in Paged Preview, DOCX, and LaTeX when filled.'
                      )}
                    </p>
                  </div>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="meta-dedication" className="block font-medium mb-1">
                      {pick('Dedicatória', 'Dedication')}
                    </label>
                    <textarea
                      id="meta-dedication"
                      rows={2}
                      value={draftMeta.dedication}
                      onChange={(e) => setDraftMeta({ ...draftMeta, dedication: e.target.value })}
                      placeholder={pick('Ex.: Aos meus pais e mentores.', 'E.g., To my family and mentors.')}
                      className="w-full p-2 rounded border"
                      style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
                    />
                  </div>
                  <div>
                    <label htmlFor="meta-epigraph" className="block font-medium mb-1">
                      {pick('Epígrafe', 'Epigraph')}
                    </label>
                    <textarea
                      id="meta-epigraph"
                      rows={2}
                      value={draftMeta.epigraph}
                      onChange={(e) => setDraftMeta({ ...draftMeta, epigraph: e.target.value })}
                      placeholder={pick('Ex.: «Saber é duvidar do óbvio.» — Autor', 'E.g., “To know is to question.” — Author')}
                      className="w-full p-2 rounded border"
                      style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
                    />
                  </div>
                  <div className="md:col-span-2">
                    <label htmlFor="meta-acknowledgments" className="block font-medium mb-1">
                      {pick('Agradecimentos', 'Acknowledgments')}
                    </label>
                    <textarea
                      id="meta-acknowledgments"
                      rows={3}
                      value={draftMeta.acknowledgments}
                      onChange={(e) => setDraftMeta({ ...draftMeta, acknowledgments: e.target.value })}
                      placeholder={pick(
                        'Agradeço ao orientador, à instituição de acolhimento e às bolsas de apoio...',
                        'I thank my advisor, host institution, and funding support...'
                      )}
                      className="w-full p-2 rounded border"
                      style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
                    />
                  </div>
                </div>
              </div>

              {/* Automatic List of Abbreviations & Acronyms */}
              <div
                className="md:col-span-2 p-3.5 rounded-lg border space-y-2.5"
                style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-hairline)' }}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="font-semibold text-sm">
                      {pick('Lista de Abreviaturas e Siglas', 'List of Abbreviations and Acronyms')} (
                      {(draftMeta.acronyms || []).filter((a) => a.acronym.trim()).length})
                    </h3>
                    <p className="text-[14px] text-[var(--text-muted)]">
                      {pick(
                        'Deteta siglas no manuscrito (ex.: Organização Mundial da Saúde (OMS)) e ordena-as alfabeticamente.',
                        'Detects acronyms in the manuscript (e.g., World Health Organization (WHO)) and sorts alphabetically.'
                      )}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        const res = extractAcronymsFromHtml(docHtml, draftMeta.acronyms || []);
                        setDraftMeta((prev) => ({ ...prev, acronyms: res.merged }));
                        setFeedback(
                          res.detected.length > 0
                            ? pick(
                                `${res.detected.length} sigla(s) detetada(s) no texto; lista ordenada com ${res.merged.length} entrada(s).`,
                                `${res.detected.length} acronym(s) detected in text; sorted list now has ${res.merged.length} entry(ies).`
                              )
                            : pick(
                                'Nenhuma nova sigla encontrada no texto atual.',
                                'No new acronyms found in current manuscript text.'
                              )
                        );
                      }}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded border text-[14px] font-medium cursor-pointer hover:bg-[var(--bg-surface)]"
                      style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-surface)' }}
                    >
                      <Search className="w-3.5 h-3.5" />
                      {pick('Detetar siglas no texto', 'Detect acronyms in text')}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const nextList: AcronymEntry[] = [
                          ...(draftMeta.acronyms || []),
                          { acronym: '', expansion: '' },
                        ];
                        setDraftMeta((prev) => ({ ...prev, acronyms: nextList }));
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded border text-[14px] font-medium cursor-pointer hover:bg-[var(--bg-surface)]"
                      style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-surface)' }}
                    >
                      <Plus className="w-3.5 h-3.5" />
                      {pick('Adicionar sigla', 'Add acronym')}
                    </button>
                  </div>
                </div>

                {(draftMeta.acronyms || []).length === 0 ? (
                  <p className="text-[14px] text-[var(--text-muted)] py-1">
                    {pick(
                      'Sem siglas definidas. Clique em "Detetar siglas no texto" ou adicione manualmente.',
                      'No acronyms defined yet. Click "Detect acronyms in text" or add manually.'
                    )}
                  </p>
                ) : (
                  <div className="space-y-1.5">
                    {(draftMeta.acronyms || []).map((entry, idx) => (
                      <div key={idx} className="flex items-center gap-2">
                        <input
                          type="text"
                          value={entry.acronym}
                          aria-label={pick(`Sigla ${idx + 1}`, `Acronym ${idx + 1}`)}
                          placeholder={pick('Sigla (ex.: OMS)', 'Acronym (e.g., WHO)')}
                          onChange={(e) => {
                            const val = e.target.value;
                            setDraftMeta((prev) => ({
                              ...prev,
                              acronyms: (prev.acronyms || []).map((item, i) =>
                                i === idx ? { ...item, acronym: val } : item
                              ),
                            }));
                          }}
                          className="w-28 shrink-0 px-2 py-1.5 rounded border font-semibold"
                          style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
                        />
                        <input
                          type="text"
                          value={entry.expansion}
                          aria-label={pick(`Forma extensa ${idx + 1}`, `Expansion ${idx + 1}`)}
                          placeholder={pick('Forma extensa / significado', 'Full expansion / meaning')}
                          onChange={(e) => {
                            const val = e.target.value;
                            setDraftMeta((prev) => ({
                              ...prev,
                              acronyms: (prev.acronyms || []).map((item, i) =>
                                i === idx ? { ...item, expansion: val } : item
                              ),
                            }));
                          }}
                          className="flex-1 min-w-0 px-2 py-1.5 rounded border"
                          style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
                        />
                        <button
                          type="button"
                          onClick={() => {
                            setDraftMeta((prev) => ({
                              ...prev,
                              acronyms: (prev.acronyms || []).filter((_, i) => i !== idx),
                            }));
                          }}
                          aria-label={pick(`Remover sigla ${entry.acronym || idx + 1}`, `Remove acronym ${entry.acronym || idx + 1}`)}
                          className="p-1.5 rounded border text-red-700 hover:bg-red-50 cursor-pointer shrink-0"
                          style={{ borderColor: 'var(--border-hairline)' }}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Errata (optional ABNT pre-textual element) */}
              <div
                className="md:col-span-2 p-3.5 rounded-lg border space-y-2"
                style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-hairline)' }}
              >
                <div className="font-semibold text-sm">
                  {pick('Errata (Opcional — Pré-textual)', 'Errata (Optional — Pre-textual)')}
                </div>
                <textarea
                  rows={2}
                  value={draftMeta.errata || ''}
                  onChange={(e) => setDraftMeta((prev) => ({ ...prev, errata: e.target.value }))}
                  placeholder={pick(
                    'Ex.: Folha 12, linha 8 — onde se lê "média arimética", leia-se "média aritmética".',
                    'E.g.: Page 12, line 8 — replace "arithmatic" with "arithmetic".'
                  )}
                  className="w-full p-2 rounded border"
                  style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
                />
              </div>

              {/* Automatic List of Symbols */}
              <div
                className="md:col-span-2 p-3.5 rounded-lg border space-y-2.5"
                style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-hairline)' }}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="font-semibold text-sm">
                      {pick('Lista de Símbolos', 'List of Symbols')} (
                      {(draftMeta.symbols || []).filter((s) => s.symbol.trim()).length})
                    </h3>
                    <p className="text-[14px] text-[var(--text-muted)]">
                      {pick(
                        'Ative a opção "Lista de Símbolos" na aba Capa e Insígnias para incluir na prévia e exportação.',
                        'Enable "List of Symbols" in the Cover & Insignia tab to include in preview and export.'
                      )}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        const res = extractSymbolsFromHtml(docHtml, draftMeta.symbols || []);
                        setDraftMeta((prev) => ({ ...prev, symbols: res.merged }));
                        setFeedback(
                          res.detected.length > 0
                            ? pick(
                                `${res.detected.length} símbolo(s) detetado(s) nas equações/texto.`,
                                `${res.detected.length} symbol(s) detected in equations/text.`
                              )
                            : pick(
                                'Nenhum símbolo matemático encontrado no texto atual.',
                                'No math symbols found in current manuscript text.'
                              )
                        );
                      }}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded border text-[14px] font-medium cursor-pointer hover:bg-[var(--bg-surface)]"
                      style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-surface)' }}
                    >
                      <Search className="w-3.5 h-3.5" />
                      {pick('Detetar símbolos nas equações', 'Detect symbols in equations')}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const nextList: SymbolEntry[] = [
                          ...(draftMeta.symbols || []),
                          { symbol: '', description: '' },
                        ];
                        setDraftMeta((prev) => ({ ...prev, symbols: nextList }));
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded border text-[14px] font-medium cursor-pointer hover:bg-[var(--bg-surface)]"
                      style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-surface)' }}
                    >
                      <Plus className="w-3.5 h-3.5" />
                      {pick('Adicionar símbolo', 'Add symbol')}
                    </button>
                  </div>
                </div>
                {(draftMeta.symbols || []).length > 0 && (
                  <div className="space-y-1.5">
                    {(draftMeta.symbols || []).map((entry, idx) => (
                      <div key={idx} className="flex items-center gap-2">
                        <input
                          type="text"
                          value={entry.symbol}
                          aria-label={pick(`Símbolo ${idx + 1}`, `Symbol ${idx + 1}`)}
                          placeholder="α"
                          onChange={(e) => {
                            const val = e.target.value;
                            setDraftMeta((prev) => ({
                              ...prev,
                              symbols: (prev.symbols || []).map((item, i) =>
                                i === idx ? { ...item, symbol: val } : item
                              ),
                            }));
                          }}
                          className="w-20 shrink-0 px-2 py-1.5 rounded border font-semibold text-center"
                          style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
                        />
                        <input
                          type="text"
                          value={entry.description}
                          aria-label={pick(`Descrição do símbolo ${idx + 1}`, `Symbol description ${idx + 1}`)}
                          placeholder={pick('Significado / unidade', 'Meaning / unit')}
                          onChange={(e) => {
                            const val = e.target.value;
                            setDraftMeta((prev) => ({
                              ...prev,
                              symbols: (prev.symbols || []).map((item, i) =>
                                i === idx ? { ...item, description: val } : item
                              ),
                            }));
                          }}
                          className="flex-1 min-w-0 px-2 py-1.5 rounded border"
                          style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setDraftMeta((prev) => ({
                              ...prev,
                              symbols: (prev.symbols || []).filter((_, i) => i !== idx),
                            }))
                          }
                          aria-label={pick(`Remover símbolo ${entry.symbol || idx + 1}`, `Remove symbol ${entry.symbol || idx + 1}`)}
                          className="p-1.5 rounded border text-red-700 hover:bg-red-50 cursor-pointer shrink-0"
                          style={{ borderColor: 'var(--border-hairline)' }}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Post-textual: Glossary */}
              <div
                className="md:col-span-2 p-3.5 rounded-lg border space-y-2.5"
                style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-hairline)' }}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-semibold text-sm">
                    {pick('Glossário (Pós-textual)', 'Glossary (Post-textual)')} (
                    {(draftMeta.glossary || []).filter((g) => g.term.trim()).length})
                  </h3>
                  <button
                    type="button"
                    onClick={() => {
                      const nextList: GlossaryEntry[] = [
                        ...(draftMeta.glossary || []),
                        { term: '', definition: '' },
                      ];
                      setDraftMeta((prev) => ({ ...prev, glossary: nextList }));
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded border text-[14px] font-medium cursor-pointer hover:bg-[var(--bg-surface)]"
                    style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-surface)' }}
                  >
                    <Plus className="w-3.5 h-3.5" />
                    {pick('Adicionar termo', 'Add term')}
                  </button>
                </div>
                {(draftMeta.glossary || []).map((entry, idx) => (
                  <div key={idx} className="flex items-center gap-2">
                    <input
                      type="text"
                      value={entry.term}
                      placeholder={pick('Termo', 'Term')}
                      onChange={(e) => {
                        const val = e.target.value;
                        setDraftMeta((prev) => ({
                          ...prev,
                          glossary: (prev.glossary || []).map((item, i) =>
                            i === idx ? { ...item, term: val } : item
                          ),
                        }));
                      }}
                      className="w-36 shrink-0 px-2 py-1.5 rounded border font-semibold"
                      style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
                    />
                    <input
                      type="text"
                      value={entry.definition}
                      placeholder={pick('Definição breve', 'Brief definition')}
                      onChange={(e) => {
                        const val = e.target.value;
                        setDraftMeta((prev) => ({
                          ...prev,
                          glossary: (prev.glossary || []).map((item, i) =>
                            i === idx ? { ...item, definition: val } : item
                          ),
                        }));
                      }}
                      className="flex-1 min-w-0 px-2 py-1.5 rounded border"
                      style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setDraftMeta((prev) => ({
                          ...prev,
                          glossary: (prev.glossary || []).filter((_, i) => i !== idx),
                        }))
                      }
                      aria-label={pick(`Remover termo ${entry.term || idx + 1}`, `Remove term ${entry.term || idx + 1}`)}
                      className="p-1.5 rounded border text-red-700 hover:bg-red-50 cursor-pointer shrink-0"
                      style={{ borderColor: 'var(--border-hairline)' }}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>

              {/* Post-textual: Appendices & Annexes */}
              {(['appendices', 'annexes'] as const).map((field) => {
                const isAppendix = field === 'appendices';
                const list = draftMeta[field] || [];
                const headingLabel = isAppendix
                  ? pick('Apêndices (Autoria própria — Pós-textual)', 'Appendices (Author-created — Post-textual)')
                  : pick('Anexos (Documentos externos — Pós-textual)', 'Annexes (External documents — Post-textual)');
                const prefix = isAppendix ? pick('APÊNDICE', 'APPENDIX') : pick('ANEXO', 'ANNEX');
                return (
                  <div
                    key={field}
                    className="md:col-span-2 p-3.5 rounded-lg border space-y-2.5"
                    style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-hairline)' }}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="font-semibold text-sm">
                        {headingLabel} ({list.length})
                      </h3>
                      <button
                        type="button"
                        onClick={() => {
                          const next: PostTextualBlock[] = [
                            ...list,
                            {
                              id: `${field}-${Date.now()}`,
                              label: formatPostTextualLetterLabel(list.length),
                              title: '',
                              content: '',
                            },
                          ];
                          setDraftMeta((prev) => ({ ...prev, [field]: next }));
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded border text-[14px] font-medium cursor-pointer hover:bg-[var(--bg-surface)]"
                        style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-surface)' }}
                      >
                        <Plus className="w-3.5 h-3.5" />
                        {isAppendix ? pick('Adicionar apêndice', 'Add appendix') : pick('Adicionar anexo', 'Add annex')}
                      </button>
                    </div>
                    {list.map((blk, idx) => {
                      const letter = blk.label || formatPostTextualLetterLabel(idx);
                      return (
                        <div
                          key={blk.id || idx}
                          className="p-2.5 rounded border space-y-1.5"
                          style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
                        >
                          <div className="flex items-center gap-2">
                            <span className="text-[14px] font-bold shrink-0">
                              {prefix} {letter}
                            </span>
                            <input
                              type="text"
                              value={blk.title}
                              placeholder={pick('Título do bloco', 'Block title')}
                              onChange={(e) => {
                                const val = e.target.value;
                                setDraftMeta((prev) => ({
                                  ...prev,
                                  [field]: (prev[field] || []).map((item, i) =>
                                    i === idx ? { ...item, title: val } : item
                                  ),
                                }));
                              }}
                              className="flex-1 min-w-0 px-2 py-1 rounded border"
                              style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-hairline)' }}
                            />
                            <button
                              type="button"
                              onClick={() =>
                                setDraftMeta((prev) => ({
                                  ...prev,
                                  [field]: (prev[field] || []).filter((_, i) => i !== idx),
                                }))
                              }
                              aria-label={pick(`Remover ${prefix} ${letter}`, `Remove ${prefix} ${letter}`)}
                              className="p-1.5 rounded border text-red-700 hover:bg-red-50 cursor-pointer shrink-0"
                              style={{ borderColor: 'var(--border-hairline)' }}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                          <textarea
                            rows={2}
                            value={blk.content}
                            placeholder={pick('Conteúdo textual ou descrição...', 'Text content or description...')}
                            onChange={(e) => {
                              const val = e.target.value;
                              setDraftMeta((prev) => ({
                                ...prev,
                                [field]: (prev[field] || []).map((item, i) =>
                                  i === idx ? { ...item, content: val } : item
                                ),
                              }));
                            }}
                            className="w-full p-2 rounded border"
                            style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-hairline)' }}
                          />
                        </div>
                      );
                    })}
                  </div>
                );
              })}

              {/* Post-textual: Subject Index */}
              <div
                className="md:col-span-2 p-3.5 rounded-lg border space-y-2"
                style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-hairline)' }}
              >
                <div className="font-semibold text-sm">
                  {pick('Índice Remissivo (Pós-textual)', 'Subject Index (Post-textual)')}
                </div>
                <p className="text-[14px] text-[var(--text-muted)]">
                  {pick(
                    'Indique termos separados por vírgula ou quebra de linha; a prévia paginada calcula as páginas automaticamente.',
                    'Enter terms separated by commas or newlines; paged preview resolves page numbers automatically.'
                  )}
                </p>
                <textarea
                  rows={2}
                  value={indexTermsInput}
                  onChange={(e) => setIndexTermsInput(e.target.value)}
                  placeholder={pick('Ex.: mobilidade urbana, coesão territorial, transporte público', 'E.g.: urban mobility, territorial cohesion, public transit')}
                  className="w-full p-2 rounded border"
                  style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
                />
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div
          className="px-5 py-3 border-t flex justify-end gap-2"
          style={{
            backgroundColor: 'var(--bg-elevated)',
            borderColor: 'var(--border-hairline)',
          }}
        >
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-1.5 rounded border text-sm cursor-pointer"
            style={{ borderColor: 'var(--border-hairline)' }}
          >
            {pick('Cancelar', 'Cancel')}
          </button>
          <button
            type="button"
            onClick={handleApplyAndSave}
            className="px-4 py-1.5 rounded text-sm font-semibold text-white cursor-pointer"
            style={{ backgroundColor: 'var(--accent-ink)' }}
          >
            {pick('Aplicar Norma & Perfil', 'Apply Standard & Profile')}
          </button>
        </div>
      </div>
    </div>
  );
};
