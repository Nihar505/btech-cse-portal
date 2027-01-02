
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
  },

  STORAGE_FLASHCARDS: "btech_cse_flashcards_v1",

  loadFlashcardConfidence() {
    return this.getJSON(this.STORAGE_FLASHCARDS, {});
  },

  saveFlashcardConfidence(confidenceMap) {
    this.setJSON(this.STORAGE_FLASHCARDS, confidenceMap);
  }
};
