import {
  BUILT_IN_PROFILES,
  DEFAULT_PROJECT_CONFIG,
  INITIAL_SAMPLE_CITATIONS,
} from '../data/academicCatalog';
import type {
  CslReference,
  InstitutionProfile,
  ProjectConfig,
  ReadingNoteCard,
} from '../types/editor';

const KEY_CONFIG = 'scriptorium_v3_project_config';
const KEY_PROFILES = 'scriptorium_v3_custom_profiles';
const KEY_CITATIONS = 'scriptorium_v3_citations';
const KEY_NOTES = 'scriptorium_v3_reading_notes';
const KEY_CHECKLIST = 'scriptorium_v3_checklist';

export function loadProjectConfig(): ProjectConfig {
  try {
    const raw = localStorage.getItem(KEY_CONFIG);
    if (!raw) return DEFAULT_PROJECT_CONFIG();
    const parsed = JSON.parse(raw) as Partial<ProjectConfig>;
    const base = DEFAULT_PROJECT_CONFIG();
    return {
      ...base,
      ...parsed,
      academicMeta: { ...base.academicMeta, ...(parsed.academicMeta || {}) },
      compass: { ...base.compass, ...(parsed.compass || {}) },
    };
  } catch {
    return DEFAULT_PROJECT_CONFIG();
  }
}

export function saveProjectConfig(config: ProjectConfig): void {
  try {
    localStorage.setItem(KEY_CONFIG, JSON.stringify(config));
  } catch {
    // ignore storage quota errors
  }
}

export function loadCustomProfiles(): InstitutionProfile[] {
  try {
    const raw = localStorage.getItem(KEY_PROFILES);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveCustomProfiles(profiles: InstitutionProfile[]): void {
  try {
    localStorage.setItem(KEY_PROFILES, JSON.stringify(profiles));
  } catch {
    // ignore
  }
}

export function getAllProfiles(customProfiles: InstitutionProfile[]): InstitutionProfile[] {
  return [...BUILT_IN_PROFILES, ...customProfiles];
}

export function resolveActiveProfile(
  profileId: string,
  customProfiles: InstitutionProfile[]
): InstitutionProfile {
  return (
    getAllProfiles(customProfiles).find((p) => p.id === profileId) || BUILT_IN_PROFILES[0]
  );
}

export function loadCitationsLibrary(): CslReference[] {
  try {
    const raw = localStorage.getItem(KEY_CITATIONS);
    if (!raw) return INITIAL_SAMPLE_CITATIONS;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : INITIAL_SAMPLE_CITATIONS;
  } catch {
    return INITIAL_SAMPLE_CITATIONS;
  }
}

export function saveCitationsLibrary(refs: CslReference[]): void {
  try {
    localStorage.setItem(KEY_CITATIONS, JSON.stringify(refs));
  } catch {
    // ignore
  }
}

export function loadReadingNotes(): ReadingNoteCard[] {
  try {
    const raw = localStorage.getItem(KEY_NOTES);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveReadingNotes(notes: ReadingNoteCard[]): void {
  try {
    localStorage.setItem(KEY_NOTES, JSON.stringify(notes));
  } catch {
    // ignore
  }
}

export function loadChecklistState(): Record<string, boolean> {
  try {
    const raw = localStorage.getItem(KEY_CHECKLIST);
    if (!raw) return {};
    return JSON.parse(raw) || {};
  } catch {
    return {};
  }
}

export function saveChecklistState(state: Record<string, boolean>): void {
  try {
    localStorage.setItem(KEY_CHECKLIST, JSON.stringify(state));
  } catch {
    // ignore
  }
}

export function parseImportedProfileJson(raw: string): InstitutionProfile | null {
  try {
    const parsed = JSON.parse(raw) as Partial<InstitutionProfile>;
    if (!parsed || !parsed.name || !parsed.page || !parsed.typography) return null;
    const base = BUILT_IN_PROFILES[0];
    return {
      ...base,
      ...parsed,
      id: `custom-${Date.now()}`,
      isBuiltIn: false,
      page: { ...base.page, ...parsed.page },
      typography: { ...base.typography, ...parsed.typography },
      headings: { ...base.headings, ...(parsed.headings || {}) },
      pagination: { ...base.pagination, ...(parsed.pagination || {}) },
      cover: { ...base.cover, ...(parsed.cover || {}) },
    };
  } catch {
    return null;
  }
}
