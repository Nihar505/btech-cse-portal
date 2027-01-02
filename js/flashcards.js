export function parseNotesToFlashcards(notesState, syllabus, semFilter = "all") {
  const unitMeta = {};
  if (syllabus && typeof syllabus === "object") {
    Object.entries(syllabus).forEach(([semKey, sem]) => {
      (sem.courses || []).forEach(course => {
        (course.units || []).forEach(unit => {
          unitMeta[unit.id] = {
            semKey,
            semLabel: sem.label || semKey,
            courseCode: course.code || "",
            unitTitle: unit.title || unit.id
          };
        });
      });
    });
  }

  const cards = [];
  Object.entries(notesState || {}).forEach(([unitId, note]) => {
    const content = (note && typeof note.content === "string") ? note.content.trim() : "";
    if (!content) return;
    const meta = unitMeta[unitId] || { semKey: "other", semLabel: "Other", courseCode: unitId, unitTitle: unitId };
    if (semFilter !== "all" && meta.semKey !== semFilter) return;

    const lines = content.split(/\r?\n/);
    let currentHeading = null;
    let currentBody = [];
    let foundHeadings = false;

    const pushHeadingCard = () => {
      if (currentHeading && currentBody.join("\n").trim()) {
        cards.push({
          id: `${unitId}::h::${currentHeading}`,
          front: currentHeading,
          back: currentBody.join("\n").trim(),
          unitId,
          semKey: meta.semKey,
          courseCode: meta.courseCode,
          unitTitle: meta.unitTitle
        });
      }
    };

    for (const line of lines) {
      const hMatch = line.match(/^#{2,3}\s+(.+)$/);
      if (hMatch) {
        foundHeadings = true;
        pushHeadingCard();
        currentHeading = hMatch[1].trim();
        currentBody = [];
      } else if (currentHeading) {
        currentBody.push(line);
      }
    }
    pushHeadingCard();

    if (!foundHeadings) {
      const boldMatches = [...content.matchAll(/\*\*([^*]+)\*\*\s*[:\-–]?\s*([^\n]*)/g)];
      boldMatches.forEach((m, idx) => {
        const front = m[1].trim();
        const back = (m[2] || "").trim() || content;
        if (front) {
          cards.push({
            id: `${unitId}::b::${idx}::${front}`,
            front,
            back,
            unitId,
            semKey: meta.semKey,
            courseCode: meta.courseCode,
            unitTitle: meta.unitTitle
          });
        }
      });
    }
  });

  return cards;
}

export function sortDeckByConfidence(cards, confidenceMap) {
  return [...cards].sort((a, b) => {
    const ca = confidenceMap[a.id] === "known" ? 1 : 0;
    const cb = confidenceMap[b.id] === "known" ? 1 : 0;
    return ca - cb;
  });
}

export async function generateAiFlashcards(unitMeta) {
  const prompt = `Create 4 concise study flashcards for ${unitMeta.courseCode} - ${unitMeta.unitTitle}. Format each as:\n## Question or Concept\nShort answer or formula.`;
  const res = await fetch("/api/ai", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ prompt, stream: false })
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Failed to generate flashcards.");
  return data.text || "";
}
