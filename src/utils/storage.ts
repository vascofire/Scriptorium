import { DEFAULT_META, INITIAL_SAMPLE_HTML } from '../data/editorialData';
import type { DocumentMeta, StoredFileEntry, ThemeMode, VersionSnapshot } from '../types/editor';
import { buildFullMarkdownDocument, htmlStringToMarkdown, parseFrontMatter } from './markdown';

const DB_NAME = 'scriptorium-editor-db';
const DB_VERSION = 1;
const STORE_HANDLES = 'handles';
const STORE_FILES = 'files';

const HISTORY_KEY = 'scriptorium-versions-v1';
const DRAFT_KEY = 'scriptorium-autosave-draft-v1';
const LEFT_W_KEY = 'editor-leftW';
const RIGHT_W_KEY = 'editor-rightW';
const THEME_KEY = 'editor-theme';
const NUMBERED_KEY = 'editor-numbered';
const ZOOM_KEY = 'editor-zoom';

export interface AutosaveDraft {
  meta: DocumentMeta;
  html: string;
  filename: string;
  updatedAt: number;
}

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB indisponível'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_HANDLES)) {
        db.createObjectStore(STORE_HANDLES);
      }
      if (!db.objectStoreNames.contains(STORE_FILES)) {
        db.createObjectStore(STORE_FILES, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function saveRootHandle(handle: FileSystemDirectoryHandle | null): Promise<void> {
  try {
    const db = await openDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_HANDLES, 'readwrite');
      const store = tx.objectStore(STORE_HANDLES);
      if (handle) {
        store.put(handle, 'root');
      } else {
        store.delete('root');
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Ignore storage failures in restricted contexts
  }
}

export async function loadRootHandle(): Promise<FileSystemDirectoryHandle | null> {
  try {
    const db = await openDB();
    return await new Promise((resolve) => {
      const tx = db.transaction(STORE_HANDLES, 'readonly');
      const req = tx.objectStore(STORE_HANDLES).get('root');
      req.onsuccess = () => resolve((req.result as FileSystemDirectoryHandle) || null);
      req.onerror = () => resolve(null);
    });
  } catch {
    return null;
  }
}

export async function seedInitialLibraryIfEmpty(): Promise<StoredFileEntry[]> {
  const existing = await listLocalFiles();
  if (existing.length > 0) return existing;

  const baseDefaultMeta = DEFAULT_META();
  const sample1Meta: DocumentMeta = {
    ...baseDefaultMeta,
    title: baseDefaultMeta.title,
    category: 'Monografia',
    tags: ['Urbanismo', 'Mobilidade Urbana', 'Políticas Públicas'],
    mode: 'monografia',
  };
  const sample1Content = buildFullMarkdownDocument(
    sample1Meta,
    htmlStringToMarkdown(INITIAL_SAMPLE_HTML)
  );

  const sample2Meta: DocumentMeta = {
    ...DEFAULT_META(),
    title: 'A mecanização no campo e o emprego rural',
    subtitle: 'Análise de tema polêmico segundo o Esquema nº 3',
    category: 'Sociedade',
    tags: ['Economia', 'Trabalho'],
    mode: 'web',
  };
  const sample2Content = buildFullMarkdownDocument(
    sample2Meta,
    [
      '# A mecanização no campo e o emprego rural',
      '',
      'Muito se debate a modernização da agricultura pelo aumento contínuo dos processos de mecanização. Diversos fatores económicos e sociais merecem análise ponderada nessa discussão.',
      '',
      '## Aspetos favoráveis',
      '',
      'Os defensores dessa transformação argumentam que a utilização de equipamentos modernos eleva significativamente a produtividade das lavouras, reduz perdas operacionais e amplia a capacidade de exportação em larga escala.',
      '',
      '## Aspetos contrários',
      '',
      'Por outro lado, críticos da automação acelerada apontam que a substituição do trabalho humano pela máquina agrava o desemprego no meio rural, impulsionando o êxodo para periferias urbanas sem infraestrutura.',
      '',
      '## Considerações finais',
      '',
      'Por todos esses aspetos, entendemos que o avanço tecnológico na agricultura é inevitável, desde que acompanhado por políticas de qualificação profissional e fixação digna do trabalhador no campo.',
    ].join('\n')
  );

  const sample3Meta: DocumentMeta = {
    ...DEFAULT_META(),
    title: 'Arquitetura da informação em editoras digitais',
    subtitle: 'Notas práticas sobre legibilidade e tipografia editorial',
    category: 'Tecnologia',
    tags: ['Design', 'Comunicação', 'Tecnologia'],
    mode: 'livre',
  };
  const sample3Content = buildFullMarkdownDocument(
    sample3Meta,
    [
      '# Arquitetura da informação em editoras digitais',
      '',
      'Projetar publicações digitais exige equilibrar conforto de leitura, hierarquia clara de títulos e separação rigorosa entre conteúdo e apresentação.',
      '',
      '## Princípios de composição',
      '',
      '- Limite a medida da coluna de leitura entre 65 e 75 caracteres por linha.',
      '- Separe secções com espaço em branco generoso e divisores sutis.',
      '- Mantenha metadados em texto limpo, evitando excesso de rótulos visuais.',
      '',
      '## Fluxo em Markdown',
      '',
      'Adotar Markdown com cabeçalho YAML garante longevidade ao acervo textual e independência de formatos proprietários.',
    ].join('\n')
  );

  const now = Date.now();
  const entries: StoredFileEntry[] = [
    {
      id: 'local-1',
      name: 'mobilidade-e-coesao-nas-metropoles.md',
      path: 'mobilidade-e-coesao-nas-metropoles.md',
      category: sample1Meta.category,
      title: sample1Meta.title,
      createdAt: now - 2 * 86_400_000,
      updatedAt: now,
      content: sample1Content,
      source: 'local',
    },
    {
      id: 'local-2',
      name: 'a-mecanizacao-no-campo.md',
      path: 'a-mecanizacao-no-campo.md',
      category: sample2Meta.category,
      title: sample2Meta.title,
      createdAt: now - 5 * 86_400_000,
      updatedAt: now - 3600_000,
      content: sample2Content,
      source: 'local',
    },
    {
      id: 'local-3',
      name: 'arquitetura-da-informacao-editorial.md',
      path: 'arquitetura-da-informacao-editorial.md',
      category: sample3Meta.category,
      title: sample3Meta.title,
      createdAt: now - 8 * 86_400_000,
      updatedAt: now - 7200_000,
      content: sample3Content,
      source: 'local',
    },
  ];

  for (const entry of entries) {
    await saveLocalFile(entry);
  }
  return entries;
}

export async function listLocalFiles(): Promise<StoredFileEntry[]> {
  try {
    const db = await openDB();
    const list: StoredFileEntry[] = await new Promise((resolve) => {
      const tx = db.transaction(STORE_FILES, 'readonly');
      const req = tx.objectStore(STORE_FILES).getAll();
      req.onsuccess = () => resolve((req.result as StoredFileEntry[]) || []);
      req.onerror = () => resolve([]);
    });
    return list.sort((a, b) => b.updatedAt - a.updatedAt);
  } catch {
    return [];
  }
}

export async function saveLocalFile(entry: StoredFileEntry): Promise<void> {
  try {
    const db = await openDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_FILES, 'readwrite');
      tx.objectStore(STORE_FILES).put(entry);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // fallback silently
  }
}

export async function deleteLocalFile(id: string): Promise<void> {
  try {
    const db = await openDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_FILES, 'readwrite');
      tx.objectStore(STORE_FILES).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // ignore
  }
}

// File System Access API operations
export function isFsAccessSupported(): boolean {
  return typeof window !== 'undefined' && typeof (window as unknown as { showDirectoryPicker?: unknown }).showDirectoryPicker === 'function';
}

export async function verifyDirPermission(
  handle: FileSystemDirectoryHandle,
  readWrite = true
): Promise<boolean> {
  try {
    const opts = { mode: readWrite ? 'readwrite' : 'read' } as const;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const h = handle as any;
    if ((await h.queryPermission(opts)) === 'granted') return true;
    if ((await h.requestPermission(opts)) === 'granted') return true;
    return false;
  } catch {
    return false;
  }
}

export async function listFsMarkdownRecursive(
  dirHandle: FileSystemDirectoryHandle,
  prefix = ''
): Promise<StoredFileEntry[]> {
  const results: StoredFileEntry[] = [];
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  for await (const [name, entry] of (dirHandle as any).entries()) {
    const relPath = prefix ? `${prefix}/${name}` : name;
    if (entry.kind === 'directory') {
      const sub = await listFsMarkdownRecursive(entry as FileSystemDirectoryHandle, relPath);
      results.push(...sub);
    } else if (entry.kind === 'file' && name.toLowerCase().endsWith('.md')) {
      try {
        const file = await (entry as FileSystemFileHandle).getFile();
        const content = await file.text();
        const { meta } = parseFrontMatter(content, DEFAULT_META());
        const parsedCreated = meta.date ? Date.parse(meta.date.replace(' ', 'T')) : NaN;
        const createdAt = Number.isFinite(parsedCreated) ? parsedCreated : (file.lastModified || Date.now());
        results.push({
          id: `fs:${relPath}`,
          name,
          path: relPath,
          category: meta.category || 'Geral',
          title: meta.title || name.replace(/\.md$/i, ''),
          createdAt,
          updatedAt: file.lastModified || Date.now(),
          content,
          source: 'fs',
        });
      } catch {
        // Skip unreadable file
      }
    }
  }
  return results.sort((a, b) => b.updatedAt - a.updatedAt);
}

async function resolveNestedDir(
  root: FileSystemDirectoryHandle,
  relPath: string
): Promise<{ dir: FileSystemDirectoryHandle; fileName: string }> {
  const parts = relPath.split('/').filter(Boolean);
  const fileName = parts.pop() || 'documento.md';
  let current = root;
  for (const part of parts) {
    current = await current.getDirectoryHandle(part, { create: true });
  }
  return { dir: current, fileName };
}

export async function writeFsFile(
  root: FileSystemDirectoryHandle,
  relPath: string,
  content: string
): Promise<void> {
  const { dir, fileName } = await resolveNestedDir(root, relPath);
  const fh = await dir.getFileHandle(fileName, { create: true });
  const writable = await fh.createWritable();
  await writable.write(content);
  await writable.close();
}

export async function deleteFsFile(
  root: FileSystemDirectoryHandle,
  relPath: string
): Promise<void> {
  const parts = relPath.split('/').filter(Boolean);
  const fileName = parts.pop();
  if (!fileName) return;
  let current = root;
  for (const part of parts) {
    current = await current.getDirectoryHandle(part);
  }
  await current.removeEntry(fileName);
}

// Version history (up to 20 entries in localStorage)
export function loadVersionHistory(): VersionSnapshot[] {
  try {
    const raw = localStorage.getItem(HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function pushVersionSnapshot(
  snapshot: Omit<VersionSnapshot, 'id'>,
  maxEntries = 20
): VersionSnapshot[] {
  const current = loadVersionHistory();
  const limit = Math.max(5, Math.min(50, Math.round(maxEntries)));
  const next: VersionSnapshot[] = [
    {
      ...snapshot,
      id: `ver-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    },
    ...current,
  ].slice(0, limit);
  try {
    localStorage.setItem(HISTORY_KEY, JSON.stringify(next));
  } catch {
    // ignore quota
  }
  return next;
}

// Autosave draft
export function saveDraftToStorage(draft: AutosaveDraft): void {
  try {
    localStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
  } catch {
    // ignore
  }
}

export function loadDraftFromStorage(): AutosaveDraft | null {
  try {
    const raw = localStorage.getItem(DRAFT_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as AutosaveDraft;
  } catch {
    return null;
  }
}

export function clearDraftStorage(): void {
  try {
    localStorage.removeItem(DRAFT_KEY);
  } catch {
    // ignore
  }
}

// Preferences
export function loadPreferences(): {
  leftW: number;
  rightW: number;
  theme: ThemeMode;
  numbered: boolean;
  zoom: number;
} {
  try {
    const leftW = Number(localStorage.getItem(LEFT_W_KEY)) || 276;
    const rightW = Number(localStorage.getItem(RIGHT_W_KEY)) || 360;
    const themeRaw = localStorage.getItem(THEME_KEY);
    const theme: ThemeMode =
      themeRaw === 'light' ||
      themeRaw === 'soft-gray' ||
      themeRaw === 'dark' ||
      themeRaw === 'high-contrast' ||
      themeRaw === 'auto'
        ? themeRaw
        : 'light';
    const numbered = localStorage.getItem(NUMBERED_KEY) === 'true';
    const zoomRaw = Number(localStorage.getItem(ZOOM_KEY));
    const zoom = Number.isFinite(zoomRaw) && zoomRaw >= 50 && zoomRaw <= 200 ? Math.round(zoomRaw) : 100;
    return {
      leftW: Math.min(440, Math.max(210, leftW)),
      rightW: Math.min(520, Math.max(270, rightW)),
      theme,
      numbered,
      zoom,
    };
  } catch {
    return { leftW: 276, rightW: 360, theme: 'light', numbered: false, zoom: 100 };
  }
}

export function savePanelWidth(side: 'left' | 'right', width: number): void {
  try {
    localStorage.setItem(side === 'left' ? LEFT_W_KEY : RIGHT_W_KEY, String(Math.round(width)));
  } catch {
    // ignore
  }
}

export function saveThemePreference(theme: ThemeMode): void {
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch {
    // ignore
  }
}

export function hasSavedNumberedPreference(): boolean {
  try {
    return localStorage.getItem(NUMBERED_KEY) !== null;
  } catch {
    return false;
  }
}

export function saveNumberedPreference(numbered: boolean): void {
  try {
    localStorage.setItem(NUMBERED_KEY, String(numbered));
  } catch {
    // ignore
  }
}

export function saveZoomPreference(zoom: number): void {
  try {
    localStorage.setItem(ZOOM_KEY, String(Math.round(zoom)));
  } catch {
    // ignore
  }
}
