
const UNSAFE_KEYS = new Set(["__proto__", "constructor", "prototype"]);
const VALID_PROGRESS_STATUSES = new Set(["completed", "in-progress", "revision", "none"]);

function isPlainObject(val) {
  return (
    val !== null &&
    typeof val === "object" &&
    !Array.isArray(val) &&
    Object.prototype.toString.call(val) === "[object Object]"
  );
}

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

  validateBackupData(parsed) {
    if (!isPlainObject(parsed)) {
      return { ok: false, error: "Invalid backup format: expected a JSON object" };
    }

    const hasProgress =
      Object.prototype.hasOwnProperty.call(parsed, "progress") && parsed.progress !== undefined;
    const hasNotes =
      Object.prototype.hasOwnProperty.call(parsed, "notes") && parsed.notes !== undefined;

    if (!hasProgress && !hasNotes) {
      return { ok: false, error: "Invalid backup format: missing progress or notes data" };
    }

    let cleanProgress = null;
    if (hasProgress) {
      if (!isPlainObject(parsed.progress)) {
        return { ok: false, error: "Invalid backup format: progress must be an object" };
      }
      cleanProgress = {};
      for (const [unitId, status] of Object.entries(parsed.progress)) {
        if (!unitId || UNSAFE_KEYS.has(unitId)) continue;
        if (typeof status !== "string" || !VALID_PROGRESS_STATUSES.has(status)) continue;
        cleanProgress[unitId] = status;
      }
    }

    let cleanNotes = null;
    if (hasNotes) {
      if (!isPlainObject(parsed.notes)) {
        return { ok: false, error: "Invalid backup format: notes must be an object" };
      }
      cleanNotes = {};
      for (const [unitId, entry] of Object.entries(parsed.notes)) {
        if (!unitId || UNSAFE_KEYS.has(unitId)) continue;
        if (!isPlainObject(entry) || typeof entry.content !== "string") continue;

        let tags = [];
        if (Array.isArray(entry.tags)) {
          tags = entry.tags
            .filter((t) => typeof t === "string")
            .map((t) => t.trim())
            .filter(Boolean);
        } else if (typeof entry.tags === "string") {
          tags = entry.tags
            .split(",")
            .map((t) => t.trim())
            .filter(Boolean);
        }

        const sanitized = { content: entry.content, tags };
        if (typeof entry.updatedAt === "string") {
          sanitized.updatedAt = entry.updatedAt;
        }
        cleanNotes[unitId] = sanitized;
      }
    }

    return { ok: true, progress: cleanProgress, notes: cleanNotes };
  },

  STORAGE_FLASHCARDS: "btech_cse_flashcards_v1",

  loadFlashcardConfidence() {
    return this.getJSON(this.STORAGE_FLASHCARDS, {});
  },

  saveFlashcardConfidence(confidenceMap) {
    this.setJSON(this.STORAGE_FLASHCARDS, confidenceMap);
  }
};
