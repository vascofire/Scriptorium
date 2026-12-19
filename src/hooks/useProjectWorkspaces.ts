import { useCallback } from 'react';
import type { Dispatch, MutableRefObject, SetStateAction } from 'react';
import { DEFAULT_META, INITIAL_SAMPLE_HTML } from '../data/editorialData';
import type {
  ArticleChapterMeta,
  ChecklistSectionLinkMap,
  CslReference,
  DocumentMeta,
  ProjectConfig,
  ProjectWorkspace,
  ReadingNoteCard,
  StoredFileEntry,
  WorkspaceAssetFolder,
  WorkspaceSectionRole,
  WritingStyleId,
} from '../types/editor';
import { markdownToHtml, parseFrontMatter } from '../utils/markdown';
import {
  addArticleChapterToWorkspace,
  addAssetToWorkspace,
  addSectionToWorkspace,
  buildProjectBundleZipBytes,
  createAcademicProjectWorkspace,
  deleteSectionFromWorkspace,
  loadChecklistSectionLinks,
  loadChecklistState,
  loadCitationsLibrary,
  loadProjectConfig,
  loadReadingNotes,
  moveSectionInWorkspace,
  parseProjectBundleZipBytes,
  removeAssetFromWorkspace,
  renameSectionInWorkspace,
  resolveDefaultStyleIdForProfile,
  updateSectionArticleMetadata,
} from '../utils/projectStorage';

type WorkspaceSectionItem = ProjectWorkspace['sections'][number];

interface UseProjectWorkspacesParams {
  workspaces: ProjectWorkspace[];
  setWorkspaces: Dispatch<SetStateAction<ProjectWorkspace[]>>;
  activeWorkspaceId: string | null;
  setActiveWorkspaceId: Dispatch<SetStateAction<string | null>>;
  activeWorkspace: ProjectWorkspace | null;
  activeSection: WorkspaceSectionItem | null;
  workspaceHydratingRef: MutableRefObject<boolean>;
  projectConfig: ProjectConfig;
  setProjectConfig: Dispatch<SetStateAction<ProjectConfig>>;
  citations: CslReference[];
  setCitations: Dispatch<SetStateAction<CslReference[]>>;
  readingNotes: ReadingNoteCard[];
  setReadingNotes: Dispatch<SetStateAction<ReadingNoteCard[]>>;
  checkedChecklistIds: Record<string, boolean>;
  setCheckedChecklistIds: Dispatch<SetStateAction<Record<string, boolean>>>;
  checklistSectionLinks: ChecklistSectionLinkMap;
  setChecklistSectionLinks: Dispatch<SetStateAction<ChecklistSectionLinkMap>>;
  meta: DocumentMeta;
  setMeta: Dispatch<SetStateAction<DocumentMeta>>;
  setCurrentFile: Dispatch<SetStateAction<StoredFileEntry | null>>;
  setActiveStyleId: Dispatch<SetStateAction<WritingStyleId>>;
  setDirty: Dispatch<SetStateAction<boolean>>;
  setSaveStatus: Dispatch<SetStateAction<'saved' | 'draft' | 'unsaved'>>;
  getCurrentEditorMarkdown: () => string;
  loadIntoEditor: (html: string, activeMeta: DocumentMeta, markDirty?: boolean) => void;
  showToast: (msg: string) => void;
  pickUi: (pt: string, en: string) => string;
}

export function useProjectWorkspaces({
  workspaces,
  setWorkspaces,
  activeWorkspaceId,
  setActiveWorkspaceId,
  activeWorkspace,
  activeSection,
  workspaceHydratingRef,
  projectConfig,
  setProjectConfig,
  citations,
  setCitations,
  readingNotes,
  setReadingNotes,
  checkedChecklistIds,
  setCheckedChecklistIds,
  checklistSectionLinks,
  setChecklistSectionLinks,
  meta,
  setMeta,
  setCurrentFile,
  setActiveStyleId,
  setDirty,
  setSaveStatus,
  getCurrentEditorMarkdown,
  loadIntoEditor,
  showToast,
  pickUi,
}: UseProjectWorkspacesParams) {
  const flushActiveWorkspaceSection = useCallback(
    (list: ProjectWorkspace[] = workspaces): ProjectWorkspace[] => {
      if (!activeWorkspaceId || !activeSection) return list;
      const bodyMd = getCurrentEditorMarkdown();
      const now = Date.now();
      return list.map((w) =>
        w.id === activeWorkspaceId
          ? {
              ...w,
              updatedAt: now,
              sections: w.sections.map((s) =>
                s.id === activeSection.id ? { ...s, content: bodyMd, updatedAt: now } : s
              ),
            }
          : w
      );
    },
    [activeSection, activeWorkspaceId, getCurrentEditorMarkdown, workspaces]
  );

  const handleSelectWorkspace = useCallback(
    (nextWorkspaceId: string | null) => {
      const flushed = flushActiveWorkspaceSection();
      setWorkspaces(flushed);
      workspaceHydratingRef.current = true;

      if (!nextWorkspaceId) {
        setActiveWorkspaceId(null);
        const standaloneCfg = loadProjectConfig();
        setProjectConfig(standaloneCfg);
        setCitations(loadCitationsLibrary());
        setReadingNotes(loadReadingNotes());
        setCheckedChecklistIds(loadChecklistState());
        setChecklistSectionLinks(loadChecklistSectionLinks());
        const fallbackMeta: DocumentMeta = {
          ...DEFAULT_META(),
          mode: standaloneCfg.mode,
        };
        setMeta(fallbackMeta);
        loadIntoEditor(INITIAL_SAMPLE_HTML, fallbackMeta, false);
        setDirty(false);
        setSaveStatus('saved');
        queueMicrotask(() => {
          workspaceHydratingRef.current = false;
        });
        showToast(pickUi('Modo de documento avulso ativado', 'Standalone document mode enabled'));
        return;
      }

      const target = flushed.find((w) => w.id === nextWorkspaceId);
      if (!target) {
        workspaceHydratingRef.current = false;
        return;
      }
      const targetSec =
        target.sections.find((s) => s.id === target.activeSectionId) || target.sections[0];
      setActiveWorkspaceId(target.id);
      setProjectConfig(target.projectConfig);
      setCitations(target.citations);
      setReadingNotes(target.readingNotes);
      setCheckedChecklistIds(target.checkedChecklistIds);
      setChecklistSectionLinks(target.checklistSectionLinks || {});
      const wsMeta: DocumentMeta = {
        ...DEFAULT_META(),
        title: targetSec?.title || target.name,
        mode: target.projectConfig.mode,
      };
      setMeta(wsMeta);
      setCurrentFile(null);
      loadIntoEditor(
        markdownToHtml(targetSec?.content || `# ${wsMeta.title}`),
        wsMeta,
        false
      );
      setDirty(false);
      setSaveStatus('saved');
      queueMicrotask(() => {
        workspaceHydratingRef.current = false;
      });
      showToast(pickUi(`Projeto ativo: ${target.name}`, `Active project: ${target.name}`));
    },
    [
      flushActiveWorkspaceSection,
      loadIntoEditor,
      pickUi,
      setActiveWorkspaceId,
      setCheckedChecklistIds,
      setChecklistSectionLinks,
      setCitations,
      setCurrentFile,
      setDirty,
      setMeta,
      setProjectConfig,
      setReadingNotes,
      setSaveStatus,
      setWorkspaces,
      showToast,
      workspaceHydratingRef,
    ]
  );

  const handleCreateWorkspace = useCallback(
    ({
      name,
      templateMode,
    }: {
      name: string;
      templateMode: 'current' | 'academic' | 'tese-artigos';
    }) => {
      const flushed = flushActiveWorkspaceSection();
      const targetConfig: ProjectConfig =
        templateMode === 'tese-artigos'
          ? {
              ...projectConfig,
              mode: 'tese-artigos',
              profileId: 'apa-7-professional',
              academicStyleId: resolveDefaultStyleIdForProfile('apa-7-professional'),
              primarySectionNewPageOverride: undefined,
              doubleSidedOverride: undefined,
            }
          : projectConfig;

      const initialSections =
        templateMode === 'current'
          ? [
              {
                title: meta.title || pickUi('Capítulo 1', 'Chapter 1'),
                content: getCurrentEditorMarkdown(),
              },
            ]
          : undefined;

      const created = createAcademicProjectWorkspace({
        name,
        projectConfig: targetConfig,
        initialSections,
        citations,
        readingNotes,
        checkedChecklistIds,
        checklistSectionLinks,
      });

      const nextList = [created, ...flushed];
      setWorkspaces(nextList);
      workspaceHydratingRef.current = true;
      setActiveWorkspaceId(created.id);
      if (templateMode === 'tese-artigos') {
        setProjectConfig(targetConfig);
        setActiveStyleId('toulmin');
      }
      const firstSec = created.sections[0];
      const wsMeta: DocumentMeta = {
        ...DEFAULT_META(),
        title: firstSec.title,
        category: templateMode === 'tese-artigos' ? 'Tese por Artigos' : DEFAULT_META().category,
        mode: created.projectConfig.mode,
      };
      setMeta(wsMeta);
      setCurrentFile(null);
      loadIntoEditor(markdownToHtml(firstSec.content), wsMeta, false);
      setDirty(false);
      setSaveStatus('saved');
      queueMicrotask(() => {
        workspaceHydratingRef.current = false;
      });
      showToast(
        pickUi(
          `Projeto multi-ficheiro "${created.name}" criado (${created.sections.length} secções)`,
          `Multi-file project "${created.name}" created (${created.sections.length} sections)`
        )
      );
    },
    [
      checkedChecklistIds,
      checklistSectionLinks,
      citations,
      flushActiveWorkspaceSection,
      getCurrentEditorMarkdown,
      loadIntoEditor,
      meta.title,
      pickUi,
      projectConfig,
      readingNotes,
      setActiveStyleId,
      setActiveWorkspaceId,
      setCurrentFile,
      setDirty,
      setMeta,
      setProjectConfig,
      setSaveStatus,
      setWorkspaces,
      showToast,
      workspaceHydratingRef,
    ]
  );

  const handleDeleteWorkspace = useCallback(
    (workspaceId: string) => {
      const target = workspaces.find((w) => w.id === workspaceId);
      const next = workspaces.filter((w) => w.id !== workspaceId);
      setWorkspaces(next);
      if (activeWorkspaceId === workspaceId) {
        workspaceHydratingRef.current = true;
        setActiveWorkspaceId(null);
        setProjectConfig(loadProjectConfig());
        setCitations(loadCitationsLibrary());
        setReadingNotes(loadReadingNotes());
        setCheckedChecklistIds(loadChecklistState());
        setChecklistSectionLinks(loadChecklistSectionLinks());
        const fallbackMeta = DEFAULT_META();
        setMeta(fallbackMeta);
        loadIntoEditor(INITIAL_SAMPLE_HTML, fallbackMeta, false);
        queueMicrotask(() => {
          workspaceHydratingRef.current = false;
        });
      }
      if (target) showToast(pickUi(`Projeto removido: ${target.name}`, `Project removed: ${target.name}`));
    },
    [
      activeWorkspaceId,
      loadIntoEditor,
      pickUi,
      setActiveWorkspaceId,
      setCheckedChecklistIds,
      setChecklistSectionLinks,
      setCitations,
      setMeta,
      setProjectConfig,
      setReadingNotes,
      setWorkspaces,
      showToast,
      workspaceHydratingRef,
      workspaces,
    ]
  );

  const handleSelectWorkspaceSection = useCallback(
    (sectionId: string) => {
      if (!activeWorkspace) return;
      const flushed = flushActiveWorkspaceSection();
      const updatedWs = flushed.find((w) => w.id === activeWorkspace.id);
      if (!updatedWs) return;
      const nextSec = updatedWs.sections.find((s) => s.id === sectionId);
      if (!nextSec) return;

      const withActive = flushed.map((w) =>
        w.id === updatedWs.id ? { ...w, activeSectionId: sectionId } : w
      );
      setWorkspaces(withActive);
      const nextMeta: DocumentMeta = {
        ...meta,
        title: nextSec.title,
        mode: updatedWs.projectConfig.mode,
      };
      setMeta(nextMeta);
      loadIntoEditor(markdownToHtml(nextSec.content || `# ${nextSec.title}`), nextMeta, false);
      setDirty(false);
      setSaveStatus('saved');
    },
    [
      activeWorkspace,
      flushActiveWorkspaceSection,
      loadIntoEditor,
      meta,
      setDirty,
      setMeta,
      setSaveStatus,
      setWorkspaces,
    ]
  );

  const handleAddWorkspaceSection = useCallback(
    (title: string) => {
      if (!activeWorkspace) return;
      const flushed = flushActiveWorkspaceSection();
      const target = flushed.find((w) => w.id === activeWorkspace.id);
      if (!target) return;
      const { workspace: updated, newSection } = addSectionToWorkspace(target, title);
      updated.activeSectionId = newSection.id;
      setWorkspaces(flushed.map((w) => (w.id === updated.id ? updated : w)));
      const nextMeta: DocumentMeta = {
        ...meta,
        title: newSection.title,
        mode: updated.projectConfig.mode,
      };
      setMeta(nextMeta);
      loadIntoEditor(markdownToHtml(newSection.content), nextMeta, false);
      showToast(pickUi(`Secção adicionada: ${newSection.filename}`, `Section added: ${newSection.filename}`));
    },
    [activeWorkspace, flushActiveWorkspaceSection, loadIntoEditor, meta, pickUi, setMeta, setWorkspaces, showToast]
  );

  const handleAddArticleChapter = useCallback(
    (title: string) => {
      if (!activeWorkspace) return;
      const flushed = flushActiveWorkspaceSection();
      const target = flushed.find((w) => w.id === activeWorkspace.id);
      if (!target) return;
      const { workspace: updated, newSection } = addArticleChapterToWorkspace(target, title);
      setWorkspaces(flushed.map((w) => (w.id === updated.id ? updated : w)));
      const nextMeta: DocumentMeta = {
        ...meta,
        title: newSection.title,
        mode: updated.projectConfig.mode,
      };
      setMeta(nextMeta);
      loadIntoEditor(markdownToHtml(newSection.content), nextMeta, false);
      showToast(
        pickUi(
          `Capítulo-artigo adicionado: ${newSection.filename}`,
          `Article chapter added: ${newSection.filename}`
        )
      );
    },
    [activeWorkspace, flushActiveWorkspaceSection, loadIntoEditor, meta, pickUi, setMeta, setWorkspaces, showToast]
  );

  const handleImportFileAsArticleChapter = useCallback(
    (file: StoredFileEntry) => {
      if (!activeWorkspace) return;
      const flushed = flushActiveWorkspaceSection();
      const target = flushed.find((w) => w.id === activeWorkspace.id);
      if (!target) return;
      const parsed = parseFrontMatter(file.content || '', DEFAULT_META());
      const importedTitle = parsed.meta.title?.trim() || file.title || file.name.replace(/\.md$/i, '');
      const cleanBody = parsed.body.trim() || `# ${importedTitle}\n\n`;
      const { workspace: updated, newSection } = addArticleChapterToWorkspace(
        target,
        importedTitle,
        {
          publicationStatus: 'em-preparacao',
          includeArticleNotice: true,
        },
        cleanBody
      );
      setWorkspaces(flushed.map((w) => (w.id === updated.id ? updated : w)));
      const nextMeta: DocumentMeta = {
        ...meta,
        title: newSection.title,
        mode: updated.projectConfig.mode,
      };
      setMeta(nextMeta);
      loadIntoEditor(markdownToHtml(newSection.content), nextMeta, false);
      showToast(
        pickUi(
          `Documento importado como artigo: ${newSection.title}`,
          `Document imported as article: ${newSection.title}`
        )
      );
    },
    [activeWorkspace, flushActiveWorkspaceSection, loadIntoEditor, meta, pickUi, setMeta, setWorkspaces, showToast]
  );

  const handleUpdateWorkspaceSectionMeta = useCallback(
    (
      sectionId: string,
      patch: { sectionRole?: WorkspaceSectionRole; articleMeta?: ArticleChapterMeta }
    ) => {
      if (!activeWorkspace) return;
      setWorkspaces((prev) =>
        prev.map((w) =>
          w.id === activeWorkspace.id ? updateSectionArticleMetadata(w, sectionId, patch) : w
        )
      );
    },
    [activeWorkspace, setWorkspaces]
  );

  const handleRenameWorkspaceSection = useCallback(
    (sectionId: string, newTitle: string) => {
      if (!activeWorkspace) return;
      setWorkspaces((prev) =>
        prev.map((w) =>
          w.id === activeWorkspace.id ? renameSectionInWorkspace(w, sectionId, newTitle) : w
        )
      );
      if (activeSection?.id === sectionId) {
        setMeta((m) => ({ ...m, title: newTitle.trim() || m.title }));
      }
      showToast(pickUi('Secção renomeada', 'Section renamed'));
    },
    [activeSection?.id, activeWorkspace, pickUi, setMeta, setWorkspaces, showToast]
  );

  const handleMoveWorkspaceSection = useCallback(
    (sectionId: string, dir: 'up' | 'down') => {
      if (!activeWorkspace) return;
      setWorkspaces((prev) =>
        prev.map((w) =>
          w.id === activeWorkspace.id ? moveSectionInWorkspace(w, sectionId, dir) : w
        )
      );
    },
    [activeWorkspace, setWorkspaces]
  );

  const handleDeleteWorkspaceSection = useCallback(
    (sectionId: string) => {
      if (!activeWorkspace || activeWorkspace.sections.length <= 1) return;
      const updated = deleteSectionFromWorkspace(activeWorkspace, sectionId);
      setWorkspaces((prev) => prev.map((w) => (w.id === activeWorkspace.id ? updated : w)));
      const nextSec =
        updated.sections.find((s) => s.id === updated.activeSectionId) || updated.sections[0];
      if (activeSection?.id === sectionId && nextSec) {
        const nextMeta: DocumentMeta = { ...meta, title: nextSec.title };
        setMeta(nextMeta);
        loadIntoEditor(markdownToHtml(nextSec.content), nextMeta, false);
      }
      showToast(pickUi('Secção removida do projeto', 'Section removed from project'));
    },
    [activeSection?.id, activeWorkspace, loadIntoEditor, meta, pickUi, setMeta, setWorkspaces, showToast]
  );

  const handleAddWorkspaceAsset = useCallback(
    (folder: WorkspaceAssetFolder, file: File) => {
      if (!activeWorkspace) return;
      const MAX_BYTES = 2 * 1024 * 1024;
      if (file.size > MAX_BYTES) {
        showToast(
          pickUi(
            'Ficheiro demasiado grande para o projeto local (máx. 2 MB).',
            'File too large for local project storage (max 2 MB).'
          )
        );
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        const dataUrl = typeof reader.result === 'string' ? reader.result : '';
        if (!dataUrl) return;
        setWorkspaces((prev) =>
          prev.map((w) =>
            w.id === activeWorkspace.id
              ? addAssetToWorkspace(w, {
                  folder,
                  filename: file.name,
                  mimeType: file.type,
                  dataUrl,
                  sizeBytes: file.size,
                })
              : w
          )
        );
        showToast(
          pickUi(
            `Adicionado a ${folder}/: ${file.name}`,
            `Added to ${folder}/: ${file.name}`
          )
        );
      };
      reader.onerror = () => {
        showToast(
          pickUi('Não foi possível ler o ficheiro selecionado.', 'Could not read the selected file.')
        );
      };
      reader.readAsDataURL(file);
    },
    [activeWorkspace, pickUi, setWorkspaces, showToast]
  );

  const handleRemoveWorkspaceAsset = useCallback(
    (assetId: string) => {
      if (!activeWorkspace) return;
      setWorkspaces((prev) =>
        prev.map((w) => (w.id === activeWorkspace.id ? removeAssetFromWorkspace(w, assetId) : w))
      );
      showToast(pickUi('Ficheiro removido da pasta do projeto.', 'File removed from project folder.'));
    },
    [activeWorkspace, pickUi, setWorkspaces, showToast]
  );

  const handleExportProjectZip = useCallback(async () => {
    if (!activeWorkspace) return;
    const flushed = flushActiveWorkspaceSection();
    setWorkspaces(flushed);
    const currentWs = flushed.find((w) => w.id === activeWorkspace.id) || activeWorkspace;
    const { bytes, filename } = await buildProjectBundleZipBytes(currentWs);
    const blob = new Blob([bytes.buffer as ArrayBuffer], { type: 'application/zip' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    showToast(pickUi(`Pacote do projeto exportado: ${filename}`, `Project bundle exported: ${filename}`));
  }, [activeWorkspace, flushActiveWorkspaceSection, pickUi, setWorkspaces, showToast]);

  const handleImportProjectZip = useCallback(
    async (file: File) => {
      try {
        const buffer = await file.arrayBuffer();
        const { workspace: imported, warnings } = await parseProjectBundleZipBytes(
          buffer,
          file.name
        );
        const flushed = flushActiveWorkspaceSection();
        setWorkspaces([imported, ...flushed]);
        workspaceHydratingRef.current = true;
        setActiveWorkspaceId(imported.id);
        setProjectConfig(imported.projectConfig);
        setCitations(imported.citations);
        setReadingNotes(imported.readingNotes);
        setCheckedChecklistIds(imported.checkedChecklistIds);
        setChecklistSectionLinks(imported.checklistSectionLinks);
        const firstSec = imported.sections[0];
        const wsMeta: DocumentMeta = {
          ...DEFAULT_META(),
          title: firstSec.title,
          mode: imported.projectConfig.mode,
        };
        setMeta(wsMeta);
        setCurrentFile(null);
        loadIntoEditor(markdownToHtml(firstSec.content || `# ${firstSec.title}`), wsMeta, false);
        setDirty(false);
        setSaveStatus('saved');
        queueMicrotask(() => {
          workspaceHydratingRef.current = false;
        });
        const warnSuffix =
          warnings.length > 0
            ? pickUi(` (${warnings.length} aviso(s))`, ` (${warnings.length} warning(s))`)
            : '';
        showToast(
          pickUi(
            `Projeto importado: "${imported.name}" (${imported.sections.length} secções, ${imported.citations.length} ref.)${warnSuffix}`,
            `Project imported: "${imported.name}" (${imported.sections.length} sections, ${imported.citations.length} refs)${warnSuffix}`
          )
        );
      } catch (err) {
        const msg =
          err instanceof Error
            ? err.message
            : pickUi('Não foi possível importar o ficheiro .ZIP.', 'Could not import .ZIP file.');
        showToast(msg);
      }
    },
    [
      flushActiveWorkspaceSection,
      loadIntoEditor,
      pickUi,
      setActiveWorkspaceId,
      setCheckedChecklistIds,
      setChecklistSectionLinks,
      setCitations,
      setCurrentFile,
      setDirty,
      setMeta,
      setProjectConfig,
      setReadingNotes,
      setSaveStatus,
      setWorkspaces,
      showToast,
      workspaceHydratingRef,
    ]
  );

  return {
    flushActiveWorkspaceSection,
    handleSelectWorkspace,
    handleCreateWorkspace,
    handleDeleteWorkspace,
    handleSelectWorkspaceSection,
    handleAddWorkspaceSection,
    handleAddArticleChapter,
    handleImportFileAsArticleChapter,
    handleUpdateWorkspaceSectionMeta,
    handleRenameWorkspaceSection,
    handleMoveWorkspaceSection,
    handleDeleteWorkspaceSection,
    handleAddWorkspaceAsset,
    handleRemoveWorkspaceAsset,
    handleExportProjectZip,
    handleImportProjectZip,
  };
}
