
window.StorageHelper = {
  getJSON(key, fallback) {
    try {
      const saved = localStorage.getItem(key);
      return saved === null ? fallback : JSON.parse(saved);
    } catch {
      return fallback;
    }
  },

  setJSON(key, value) {
    localStorage.setItem(key, JSON.stringify(value));
  }
};

export const STORAGE_FLASHCARDS = "btech_cse_flashcards_v1";

export function loadFlashcardConfidence() {
  try {
    const raw = localStorage.getItem(STORAGE_FLASHCARDS);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

export function saveFlashcardConfidence(confidenceMap) {
  localStorage.setItem(STORAGE_FLASHCARDS, JSON.stringify(confidenceMap));
}
