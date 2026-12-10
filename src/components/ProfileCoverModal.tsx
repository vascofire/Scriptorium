import React, { useRef, useState } from 'react';
import { Award, Check, Copy, Download, FileUp, ImagePlus, Plus, Trash2, Upload, X } from 'lucide-react';
import { BUILT_IN_PROFILES, PRESET_INSIGNIA_SVGS } from '../data/academicCatalog';
import type {
  AcademicMeta,
  InsigniaLayout,
  InstitutionProfile,
  PageNumberPosition,
  PreTextualNumbering,
  RunningHeadMode,
} from '../types/editor';
import { parseImportedProfileJson } from '../utils/projectStorage';
import { SourceTag } from './SourceTag';

interface ProfileCoverModalProps {
  open: boolean;
  activeProfile: InstitutionProfile;
  allProfiles: InstitutionProfile[];
  academicMeta: AcademicMeta;
  apaPaperSizeOverride?: 'A4' | 'Letter';
  docTitle: string;
  docAuthor: string;
  onClose: () => void;
  onSelectProfile: (profileId: string) => void;
  onChangeApaPaperSize?: (size: 'A4' | 'Letter') => void;
  onSaveCustomProfile: (profile: InstitutionProfile) => void;
  onDeleteCustomProfile: (profileId: string) => void;
  onSaveAcademicMeta: (meta: AcademicMeta) => void;
}

export const ProfileCoverModal: React.FC<ProfileCoverModalProps> = ({
  open,
  activeProfile,
  allProfiles,
  academicMeta,
  apaPaperSizeOverride = 'A4',
  docTitle,
  docAuthor,
  onClose,
  onSelectProfile,
  onChangeApaPaperSize,
  onSaveCustomProfile,
  onDeleteCustomProfile,
  onSaveAcademicMeta,
}) => {
  const [tab, setTab] = useState<'perfil' | 'insignias' | 'paginacao' | 'metadados'>('perfil');
  const [draftProfile, setDraftProfile] = useState<InstitutionProfile>(activeProfile);
  const [draftMeta, setDraftMeta] = useState<AcademicMeta>(academicMeta);
  const [kwInput, setKwInput] = useState(academicMeta.keywords.join(', '));
  const [feedback, setFeedback] = useState<string | null>(null);
  const importJsonRef = useRef<HTMLInputElement | null>(null);
  const templateDocxRef = useRef<HTMLInputElement | null>(null);

  React.useEffect(() => {
    if (open) {
      setDraftProfile(activeProfile);
      setDraftMeta(academicMeta);
      setKwInput(academicMeta.keywords.join(', '));
      setFeedback(null);
    }
  }, [open, activeProfile, academicMeta]);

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
        setFeedback(`Template OOXML "${file.name}" anexado ao perfil.`);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleCloneAsCustom = (fromZero = false) => {
    const base = fromZero ? BUILT_IN_PROFILES[0] : draftProfile;
    const cloned: InstitutionProfile = {
      ...base,
      id: `custom-${Date.now()}`,
      name: fromZero ? 'Novo Perfil Institucional (Do Zero)' : `${base.shortName} (Personalizado)`,
      shortName: fromZero ? 'Institucional' : `${base.shortName} Custom`,
      standardFamily: 'custom',
      isBuiltIn: false,
    };
    onSaveCustomProfile(cloned);
    onSelectProfile(cloned.id);
    setDraftProfile(cloned);
    setFeedback('Perfil editável criado e selecionado!');
  };

  const handleApplyAndSave = () => {
    const cleanMeta: AcademicMeta = {
      ...draftMeta,
      keywords: kwInput
        .split(/[,;]/)
        .map((s) => s.trim())
        .filter(Boolean),
    };
    onSaveAcademicMeta(cleanMeta);

    if (draftProfile.isBuiltIn) {
      const isApaBuiltIn =
        draftProfile.standardFamily === 'apa7' || draftProfile.standardFamily === 'apa6';
      if (isApaBuiltIn && onChangeApaPaperSize) {
        onChangeApaPaperSize(draftProfile.page.size);
      }
      const normalizeForDiff = (prof: InstitutionProfile) =>
        isApaBuiltIn ? { ...prof, page: { ...prof.page, size: 'A4' as const } } : prof;
      const modifiedBuiltIn =
        JSON.stringify(normalizeForDiff(draftProfile)) !==
        JSON.stringify(normalizeForDiff(activeProfile));
      if (modifiedBuiltIn) {
        const customCopy: InstitutionProfile = {
          ...draftProfile,
          id: `custom-${Date.now()}`,
          name: `${draftProfile.shortName} — Personalizado`,
          shortName: `${draftProfile.shortName} (Meu)`,
          isBuiltIn: false,
        };
        onSaveCustomProfile(customCopy);
        onSelectProfile(customCopy.id);
      } else {
        onSelectProfile(draftProfile.id);
      }
    } else {
      onSaveCustomProfile(draftProfile);
      onSelectProfile(draftProfile.id);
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

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label="Normas, Perfil Institucional, Insígnias e Capa"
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
              Normas Académicas, Perfil Institucional, Insígnias & Capa
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar janela de perfil"
            className="p-1 rounded hover:bg-[var(--bg-surface)] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div
          className="flex flex-wrap items-center gap-1 px-5 pt-2 border-b text-xs"
          style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-elevated)' }}
        >
          {(
            [
              ['perfil', '1. Norma & Perfis'],
              ['insignias', '2. Capa & Insígnias'],
              ['paginacao', '3. Margens, Tipografia & Paginação'],
              ['metadados', '4. Dados Institucionais & Resumo'],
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
        <div className="flex-1 min-h-0 overflow-y-auto p-5 text-xs">
          {feedback && (
            <div className="mb-3 px-3 py-2 rounded border text-xs flex items-center gap-2 bg-emerald-50 border-emerald-200 text-emerald-900">
              <Check className="w-4 h-4 shrink-0" />
              <span>{feedback}</span>
            </div>
          )}

          {tab === 'perfil' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="font-semibold text-sm">Escolha uma Norma Base ou Crie um Perfil Reutilizável</h3>
                  <p className="text-[11px] text-[var(--text-muted)]">
                    APA 7.ª (atual) e APA 6.ª (legado) estão incluídas em prioridade, além de ABNT 2024/2011 e Norma Portuguesa (NP ISO 690:2024).
                  </p>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleCloneAsCustom(false)}
                    className="flex items-center gap-1 px-2.5 py-1.5 rounded border cursor-pointer hover:bg-[var(--bg-elevated)]"
                    style={{ borderColor: 'var(--border-hairline)' }}
                  >
                    <Copy className="w-3.5 h-3.5" /> Clonar Atual
                  </button>
                  <button
                    type="button"
                    onClick={() => handleCloneAsCustom(true)}
                    className="flex items-center gap-1 px-2.5 py-1.5 rounded border cursor-pointer hover:bg-[var(--bg-elevated)]"
                    style={{ borderColor: 'var(--border-hairline)' }}
                  >
                    <Plus className="w-3.5 h-3.5" /> Novo do Zero
                  </button>
                  <button
                    type="button"
                    onClick={handleExportJson}
                    className="flex items-center gap-1 px-2.5 py-1.5 rounded border cursor-pointer hover:bg-[var(--bg-elevated)]"
                    style={{ borderColor: 'var(--border-hairline)' }}
                  >
                    <Download className="w-3.5 h-3.5" /> Exportar JSON
                  </button>
                  <button
                    type="button"
                    onClick={() => importJsonRef.current?.click()}
                    className="flex items-center gap-1 px-2.5 py-1.5 rounded border cursor-pointer hover:bg-[var(--bg-elevated)]"
                    style={{ borderColor: 'var(--border-hairline)' }}
                  >
                    <Upload className="w-3.5 h-3.5" /> Importar JSON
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
                        const parsed = parseImportedProfileJson(txt);
                        if (parsed) {
                          onSaveCustomProfile(parsed);
                          onSelectProfile(parsed.id);
                          setDraftProfile(parsed);
                          setFeedback(`Perfil "${parsed.name}" importado!`);
                        }
                      });
                    }}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {allProfiles.map((prof) => {
                  const selected = draftProfile.id === prof.id;
                  const isApa = prof.standardFamily === 'apa7' || prof.standardFamily === 'apa6';
                  const effectivePaper = selected
                    ? draftProfile.page.size
                    : isApa
                    ? apaPaperSizeOverride
                    : prof.page.size;
                  return (
                    <div
                      key={prof.id}
                      onClick={() =>
                        setDraftProfile(
                          isApa
                            ? { ...prof, page: { ...prof.page, size: apaPaperSizeOverride } }
                            : prof
                        )
                      }
                      className="p-3 rounded-lg border cursor-pointer transition-colors relative"
                      style={{
                        backgroundColor: selected ? 'var(--bg-elevated)' : 'var(--bg-surface)',
                        borderColor: selected ? 'var(--accent-ink)' : 'var(--border-hairline)',
                        boxShadow: selected ? '0 0 0 1px var(--accent-ink)' : undefined,
                      }}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="font-semibold text-xs">{prof.name}</div>
                        {!prof.isBuiltIn && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onDeleteCustomProfile(prof.id);
                              if (draftProfile.id === prof.id) setDraftProfile(BUILT_IN_PROFILES[0]);
                            }}
                            title="Eliminar perfil personalizado"
                            className="p-0.5 text-[var(--danger-ink)] hover:opacity-80 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                      <div className="mt-1.5 text-[11px] text-[var(--text-muted)] space-y-0.5">
                        <div>
                          Papel {effectivePaper} · Margens {prof.page.marginTopCm}/{prof.page.marginLeftCm}/{prof.page.marginBottomCm}/{prof.page.marginRightCm} cm
                        </div>
                        <div>
                          {prof.typography.fontFamily} {prof.typography.fontSizePt}pt · Entrelinha {prof.typography.lineSpacing}
                        </div>
                        <div className="text-[10px] text-[var(--text-subtle)] truncate">
                          <SourceTag src={prof.sourceRef} prefix="Fonte: " />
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
                    <div className="font-medium">Papel nos perfis APA: A4 vs US Letter</div>
                    <div className="text-[11px] text-[var(--text-muted)]">
                      A norma americana especifica Letter (21,59 × 27,94 cm); instituições lusófonas usam A4 (21,0 × 29,7 cm).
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
                          className="px-2.5 py-1 rounded border text-xs font-medium cursor-pointer"
                          style={{
                            backgroundColor: active ? 'var(--accent-ink)' : 'var(--bg-surface)',
                            borderColor: active ? 'var(--accent-ink)' : 'var(--border-hairline)',
                            color: active ? '#FFFFFF' : 'var(--text-ink)',
                          }}
                        >
                          {sz === 'A4' ? 'A4 (21 × 29,7 cm)' : 'Letter (EUA)'}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {!draftProfile.isBuiltIn && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t" style={{ borderColor: 'var(--border-hairline)' }}>
                  <div>
                    <label className="block font-medium mb-1">Nome do Perfil Institucional</label>
                    <input
                      type="text"
                      value={draftProfile.name}
                      onChange={(e) => setDraftProfile({ ...draftProfile, name: e.target.value })}
                      className="w-full p-2 rounded border"
                      style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-hairline)' }}
                    />
                  </div>
                  <div>
                    <label className="block font-medium mb-1">Sigla / Nome Curto</label>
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
                  <div className="font-medium">Template Word Institucional (.docx) — Opcional</div>
                  <div className="text-[11px] text-[var(--text-muted)]">
                    {draftProfile.templateDocxName
                      ? `Template ativo: ${draftProfile.templateDocxName} (será usado pelo Motor OpenXML Patcher)`
                      : 'Pode anexar um modelo .docx da sua universidade com marcadores {{TITLE}}, {{AUTHOR}}, {{BODY}}.'}
                  </div>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => templateDocxRef.current?.click()}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded border cursor-pointer"
                    style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
                  >
                    <FileUp className="w-3.5 h-3.5" /> Anexar .docx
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
                      Remover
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
                  Incluir Capa Académica na Exportação & Vista Paginada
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
                    Incluir Resumo / Abstract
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
                    Incluir Sumário (Índice)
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
                    Folha de Aprovação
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
                    Lista de Figuras / Tabelas
                  </label>
                </div>

                {/* Insignia Uploads */}
                <div className="p-3 rounded-lg border space-y-3" style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-elevated)' }}>
                  <div className="font-semibold">Insígnias Superiores (País e/ou Instituição)</div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div>
                      <div className="text-[11px] font-medium mb-1">Insígnia do País / República</div>
                      <div className="flex flex-wrap gap-1.5">
                        <label className="flex items-center gap-1 px-2 py-1 rounded border bg-[var(--bg-surface)] cursor-pointer text-[11px]" style={{ borderColor: 'var(--border-hairline)' }}>
                          <ImagePlus className="w-3.5 h-3.5" /> Carregar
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
                          className="px-2 py-1 rounded border text-[11px] cursor-pointer"
                          style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-surface)' }}
                        >
                          Usar Emblema Padrão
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
                            className="px-2 py-1 rounded border text-[11px] text-[var(--danger-ink)] cursor-pointer"
                            style={{ borderColor: 'var(--border-hairline)' }}
                          >
                            Limpar
                          </button>
                        )}
                      </div>
                    </div>

                    <div>
                      <div className="text-[11px] font-medium mb-1">Brasão / Logótipo da Instituição</div>
                      <div className="flex flex-wrap gap-1.5">
                        <label className="flex items-center gap-1 px-2 py-1 rounded border bg-[var(--bg-surface)] cursor-pointer text-[11px]" style={{ borderColor: 'var(--border-hairline)' }}>
                          <ImagePlus className="w-3.5 h-3.5" /> Carregar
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
                          className="px-2 py-1 rounded border text-[11px] cursor-pointer"
                          style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-surface)' }}
                        >
                          Usar Selo Padrão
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
                            className="px-2 py-1 rounded border text-[11px] text-[var(--danger-ink)] cursor-pointer"
                            style={{ borderColor: 'var(--border-hairline)' }}
                          >
                            Limpar
                          </button>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-[11px] font-medium mb-1">Posição Relativa Superior</label>
                      <select
                        value={draftProfile.cover.insigniaLayout}
                        onChange={(e) =>
                          setDraftProfile({
                            ...draftProfile,
                            cover: { ...draftProfile.cover, insigniaLayout: e.target.value as InsigniaLayout },
                          })
                        }
                        className="w-full p-1.5 rounded border"
                        style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
                      >
                        <option value="stacked-center">Empilhadas ao Centro (País → Instituição)</option>
                        <option value="split-top">Topo Dividido (País Esq. · Instituição Dir.)</option>
                        <option value="left-header">Cabeçalho Esquerdo (Insígnia + Texto)</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium mb-1">Altura das Insígnias (cm)</label>
                      <input
                        type="number"
                        step="0.2"
                        min="0.8"
                        max="4.0"
                        value={draftProfile.cover.insigniaHeightCm}
                        onChange={(e) =>
                          setDraftProfile({
                            ...draftProfile,
                            cover: { ...draftProfile.cover, insigniaHeightCm: Number(e.target.value) || 1.8 },
                          })
                        }
                        className="w-full p-1.5 rounded border"
                        style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* Live Cover Mini-Preview */}
              <div className="lg:col-span-6 flex justify-center">
                <div
                  className="w-full max-w-[340px] aspect-[210/297] bg-white text-slate-900 border border-slate-300 shadow-md p-6 flex flex-col justify-between text-center"
                  style={{ fontFamily: draftProfile.typography.fontFamily }}
                >
                  <div>
                    {/* Top Insignias Preview */}
                    {(draftProfile.cover.countryInsigniaDataUrl || draftProfile.cover.institutionInsigniaDataUrl) && (
                      <div
                        className={`mb-3 ${
                          draftProfile.cover.insigniaLayout === 'split-top'
                            ? 'flex items-center justify-between'
                            : draftProfile.cover.insigniaLayout === 'left-header'
                            ? 'flex items-center gap-3 text-left'
                            : 'flex flex-col items-center gap-1.5'
                        }`}
                      >
                        {draftProfile.cover.countryInsigniaDataUrl && (
                          <img
                            src={draftProfile.cover.countryInsigniaDataUrl}
                            alt="Insígnia do País"
                            className="h-9 w-auto object-contain"
                          />
                        )}
                        {draftProfile.cover.institutionInsigniaDataUrl && (
                          <img
                            src={draftProfile.cover.institutionInsigniaDataUrl}
                            alt="Insígnia Institucional"
                            className="h-9 w-auto object-contain"
                          />
                        )}
                        {draftProfile.cover.insigniaLayout === 'left-header' && (
                          <div className="text-[9px] font-bold uppercase leading-tight">
                            {draftMeta.institution || 'Instituição'}
                          </div>
                        )}
                      </div>
                    )}

                    {draftProfile.cover.insigniaLayout !== 'left-header' && (
                      <div className="text-[10px] font-bold uppercase tracking-wide">
                        {draftMeta.institution || 'UNIVERSIDADE DE EXEMPLO'}
                        {draftMeta.faculty && (
                          <div className="font-normal text-[9px] mt-0.5 normal-case text-slate-600">
                            {draftMeta.faculty}
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="my-auto px-2">
                    <div className="text-xs font-bold leading-snug">{docTitle || 'Título do Trabalho'}</div>
                    <div className="text-[10px] text-slate-700 mt-3">{docAuthor || 'Autor(a)'}</div>
                    {draftMeta.course && (
                      <div className="text-[9px] text-slate-500 mt-1">{draftMeta.course}</div>
                    )}
                    {draftMeta.advisor && (
                      <div className="text-[9px] text-slate-500 mt-0.5">Orientação: {draftMeta.advisor}</div>
                    )}
                  </div>

                  <div className="text-[9.5px] text-slate-700">
                    {[draftMeta.city, draftMeta.country, draftMeta.year].filter(Boolean).join(' · ')}
                  </div>
                </div>
              </div>
            </div>
          )}

          {tab === 'paginacao' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="p-3.5 rounded-lg border space-y-2.5" style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-elevated)' }}>
                <div className="font-semibold">Dimensões da Página & Margens (cm)</div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block mb-1">Tamanho do Papel</label>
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
                      <option value="A4">A4 (21,0 × 29,7 cm)</option>
                      <option value="Letter">US Letter (21,59 × 27,94 cm — APA)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block mb-1">Tipo de letra</label>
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
                      ['marginTopCm', 'Superior'],
                      ['marginBottomCm', 'Inferior'],
                      ['marginLeftCm', 'Esquerda'],
                      ['marginRightCm', 'Direita'],
                    ] as const
                  ).map(([key, label]) => (
                    <div key={key}>
                      <label className="block text-[11px] mb-1">{label}</label>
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
                    <label className="block text-[11px] mb-1">Corpo (pt)</label>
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
                    <label className="block text-[11px] mb-1">Entrelinha</label>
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
                      <option value={1.0}>1.0 (Simples)</option>
                      <option value={1.15}>1.15</option>
                      <option value={1.5}>1.5 (ABNT / NP)</option>
                      <option value={2.0}>2.0 (Duplo — APA)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] mb-1">Recuo 1.ª Linha (cm)</label>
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
                <div className="grid grid-cols-4 gap-2 pt-1">
                  <div>
                    <label className="block text-[11px] mb-1">H1 (pt)</label>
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
                    <label className="block text-[11px] mb-1">H2 (pt)</label>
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
                    <label className="block text-[11px] mb-1">Citação (pt)</label>
                    <input
                      type="number"
                      min="6"
                      max="24"
                      step="0.5"
                      value={draftProfile.typography.longQuoteSizePt}
                      onChange={(e) =>
                        setDraftProfile({
                          ...draftProfile,
                          typography: { ...draftProfile.typography, longQuoteSizePt: Number(e.target.value) || 10 },
                        })
                      }
                      className="w-full p-1.5 rounded border"
                      style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] mb-1">Notas (pt)</label>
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
              </div>

              <div className="p-3.5 rounded-lg border space-y-2.5" style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-elevated)' }}>
                <div className="font-semibold">Paginação, Cabeçalhos Correntes & Quebras</div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[11px] mb-1">Posição do N.º de Página</label>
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
                      <option value="top-right">Superior Direito (APA / ABNT)</option>
                      <option value="bottom-right">Inferior Direito</option>
                      <option value="bottom-center">Inferior Centrado</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] mb-1">Numeração Pré-Textual</label>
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
                      <option value="arabic-continuous">Arábica Contínua (APA)</option>
                      <option value="roman-lower">Romana Minúscula (i, ii, iii)</option>
                      <option value="none">Oculta nos pré-textuais (ABNT)</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] mb-1">Cabeçalho Corrente (Running Head)</label>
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
                    <option value="none">Sem cabeçalho de texto (APA 7 Estudante / ABNT)</option>
                    <option value="apa7-professional">TÍTULO ABREVIADO (APA 7 Profissional)</option>
                    <option value="apa6-prefix">Running head: TÍTULO ABREVIADO (APA 6 Capa)</option>
                    <option value="section-title">Título do Trabalho nas Páginas de Corpo</option>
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
                    Mostrar número na página de Capa (exigido na APA 7)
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
                    Iniciar cada Título Principal (H1) em nova página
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
                    Manter títulos ligados ao parágrafo seguinte (evitar títulos órfãos)
                  </label>
                </div>
              </div>
            </div>
          )}

          {tab === 'metadados' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <label className="block font-medium mb-1">Instituição / Universidade</label>
                <input type="text" value={draftMeta.institution} onChange={(e) => setDraftMeta({ ...draftMeta, institution: e.target.value })} className="w-full p-2 rounded border" style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-hairline)' }} />
              </div>
              <div>
                <label className="block font-medium mb-1">Faculdade / Escola</label>
                <input type="text" value={draftMeta.faculty} onChange={(e) => setDraftMeta({ ...draftMeta, faculty: e.target.value })} className="w-full p-2 rounded border" style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-hairline)' }} />
              </div>
              <div>
                <label className="block font-medium mb-1">Curso / Programa / Disciplina</label>
                <input type="text" value={draftMeta.course} onChange={(e) => setDraftMeta({ ...draftMeta, course: e.target.value })} className="w-full p-2 rounded border" style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-hairline)' }} />
              </div>
              <div>
                <label className="block font-medium mb-1">Orientador(a)</label>
                <input type="text" value={draftMeta.advisor} onChange={(e) => setDraftMeta({ ...draftMeta, advisor: e.target.value })} className="w-full p-2 rounded border" style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-hairline)' }} />
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block font-medium mb-1">Cidade</label>
                  <input type="text" value={draftMeta.city} onChange={(e) => setDraftMeta({ ...draftMeta, city: e.target.value })} className="w-full p-2 rounded border" style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-hairline)' }} />
                </div>
                <div>
                  <label className="block font-medium mb-1">País</label>
                  <input type="text" value={draftMeta.country} onChange={(e) => setDraftMeta({ ...draftMeta, country: e.target.value })} className="w-full p-2 rounded border" style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-hairline)' }} />
                </div>
                <div>
                  <label className="block font-medium mb-1">Ano</label>
                  <input type="text" value={draftMeta.year} onChange={(e) => setDraftMeta({ ...draftMeta, year: e.target.value })} className="w-full p-2 rounded border" style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-hairline)' }} />
                </div>
              </div>
              <div>
                <label className="block font-medium mb-1">Running Head (Título Abreviado ≤ 50 car.)</label>
                <input type="text" maxLength={50} value={draftMeta.runningHeadShort} onChange={(e) => setDraftMeta({ ...draftMeta, runningHeadShort: e.target.value.toUpperCase() })} className="w-full p-2 rounded border" style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-hairline)' }} />
              </div>
              <div className="md:col-span-2">
                <label className="block font-medium mb-1">Palavras-chave (separadas por vírgula ou ponto e vírgula)</label>
                <input type="text" value={kwInput} onChange={(e) => setKwInput(e.target.value)} className="w-full p-2 rounded border" style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-hairline)' }} />
              </div>
              <div className="md:col-span-2">
                <label className="block font-medium mb-1">Resumo (Português)</label>
                <textarea rows={3} value={draftMeta.abstractPt} onChange={(e) => setDraftMeta({ ...draftMeta, abstractPt: e.target.value })} className="w-full p-2 rounded border" style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-hairline)' }} />
              </div>
              <div className="md:col-span-2">
                <label className="block font-medium mb-1">Abstract (English — opcional)</label>
                <textarea rows={2} value={draftMeta.abstractEn} onChange={(e) => setDraftMeta({ ...draftMeta, abstractEn: e.target.value })} className="w-full p-2 rounded border" style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-hairline)' }} />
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
            className="px-3.5 py-1.5 rounded border text-xs cursor-pointer"
            style={{ borderColor: 'var(--border-hairline)' }}
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={handleApplyAndSave}
            className="px-4 py-1.5 rounded text-xs font-semibold text-white cursor-pointer"
            style={{ backgroundColor: 'var(--accent-ink)' }}
          >
            Aplicar Norma & Perfil
          </button>
        </div>
      </div>
    </div>
  );
};
