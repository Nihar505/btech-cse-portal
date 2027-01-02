
window.StorageHelper = {
  getJSON(key, fallback) {
    try {
      const saved = localStorage.getItem(key);
      if (saved === null) return fallback;
      const parsed = JSON.parse(saved);
      return parsed === null ? fallback : parsed;
    } catch {
      return fallback;
    }
  },

  setJSON(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch {
      return false;
    }
  },

  STORAGE_FLASHCARDS: "btech_cse_flashcards_v1",

  loadFlashcardConfidence() {
    return this.getJSON(this.STORAGE_FLASHCARDS, {});
  },

  saveFlashcardConfidence(confidenceMap) {
    this.setJSON(this.STORAGE_FLASHCARDS, confidenceMap);
  }
};
