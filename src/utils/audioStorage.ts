import { SlideItem, VoicePersonaGender } from '../data/slides';

export interface StoredSlideAudio {
  slideId: number;
  audioBase64: string;
  mimeType: string;
  durationSec: number;
  sizeBytes: number;
  voiceName: string;
  personaGender?: VoicePersonaGender;
  generatedAt: number;
  textSnapshot: string;
}

const SLIDES_STORAGE_KEY = 'trong_dong_slides_v2';
const SCRIPTS_STORAGE_KEY = 'trong_dong_scripts_v2';
const PERSONA_STORAGE_KEY = 'trong_dong_persona_v2';
const PROJECT_NAME_STORAGE_KEY = 'nghe_an_studio_project_name_v1';
const GEMINI_API_KEY_STORAGE_KEY = 'nghe_an_studio_gemini_api_key_v1';

export function loadStoredGeminiApiKey(): string {
  try {
    return (localStorage.getItem(GEMINI_API_KEY_STORAGE_KEY) || '').trim();
  } catch {
    return '';
  }
}

export function saveStoredGeminiApiKey(apiKey: string): void {
  try {
    const trimmed = apiKey.trim();
    if (trimmed) {
      localStorage.setItem(GEMINI_API_KEY_STORAGE_KEY, trimmed);
    } else {
      localStorage.removeItem(GEMINI_API_KEY_STORAGE_KEY);
    }
  } catch {
    // Ignore storage errors
  }
}

export function clearStoredGeminiApiKey(): void {
  try {
    localStorage.removeItem(GEMINI_API_KEY_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}

export function loadProjectName(fallback: string): string {
  try {
    const raw = localStorage.getItem(PROJECT_NAME_STORAGE_KEY);
    return raw && raw.trim().length > 0 ? raw : fallback;
  } catch {
    return fallback;
  }
}

export function saveProjectName(name: string): void {
  try {
    localStorage.setItem(PROJECT_NAME_STORAGE_KEY, name);
  } catch {
    // Ignore storage errors
  }
}

export function loadSavedSlides(fallback: SlideItem[]): SlideItem[] {
  try {
    const raw = localStorage.getItem(SLIDES_STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) {
      return (parsed as SlideItem[]).map(({ id, code, sectionLabel, title, fileName, defaultText, isCustom }) => ({
        id,
        code,
        sectionLabel,
        title,
        fileName,
        defaultText,
        isCustom,
      }));
    }
    return fallback;
  } catch {
    return fallback;
  }
}

export function saveSlidesList(slides: SlideItem[]): void {
  try {
    localStorage.setItem(SLIDES_STORAGE_KEY, JSON.stringify(slides));
  } catch {
    // Ignore quota errors
  }
}

export function loadSavedScripts(fallback: Record<number, string>): Record<number, string> {
  try {
    const raw = localStorage.getItem(SCRIPTS_STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object') {
      return { ...fallback, ...parsed };
    }
    return fallback;
  } catch {
    return fallback;
  }
}

export function saveScriptsMap(scripts: Record<number, string>): void {
  try {
    localStorage.setItem(SCRIPTS_STORAGE_KEY, JSON.stringify(scripts));
  } catch {
    // Ignore quota errors
  }
}

export function loadSelectedPersona(): VoicePersonaGender {
  try {
    const raw = localStorage.getItem(PERSONA_STORAGE_KEY);
    return raw === 'male' ? 'male' : 'female';
  } catch {
    return 'female';
  }
}

export function saveSelectedPersona(gender: VoicePersonaGender): void {
  try {
    localStorage.setItem(PERSONA_STORAGE_KEY, gender);
  } catch {
    // Ignore storage errors
  }
}

const DB_NAME = 'trong_dong_audio_studio_v1';
const STORE_NAME = 'slide_audio';

function openAudioDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'slideId' });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function loadAllStoredAudio(): Promise<Record<number, StoredSlideAudio>> {
  try {
    const db = await openAudioDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.getAll();
      req.onsuccess = () => {
        const result: Record<number, StoredSlideAudio> = {};
        for (const item of req.result as StoredSlideAudio[]) {
          result[item.slideId] = item;
        }
        resolve(result);
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    return {};
  }
}

export async function saveStoredAudio(record: StoredSlideAudio): Promise<void> {
  try {
    const db = await openAudioDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(record);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Non-fatal if browser blocks IndexedDB in restricted contexts
  }
}

export async function deleteStoredAudio(slideId: number): Promise<void> {
  try {
    const db = await openAudioDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(slideId);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Ignore storage errors
  }
}

export async function clearAllStoredAudio(): Promise<void> {
  try {
    const db = await openAudioDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Ignore storage errors
  }
}

export async function purgeAllLocalCaches(): Promise<void> {
  try {
    localStorage.removeItem(SLIDES_STORAGE_KEY);
    localStorage.removeItem(SCRIPTS_STORAGE_KEY);
    localStorage.removeItem(PERSONA_STORAGE_KEY);
    localStorage.removeItem(PROJECT_NAME_STORAGE_KEY);
    sessionStorage.clear();
  } catch {
    // Ignore storage errors
  }
  await clearAllStoredAudio();
}
