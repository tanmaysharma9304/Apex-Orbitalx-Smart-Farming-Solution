// Dated notes a farmer keeps: [{ id, crop, date, ... }].

// One crop's entries, newest first.
export const entriesOf = (log, crop) =>
  (Array.isArray(log) ? log : [])
    .filter((e) => e.crop === crop)
    .sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id);
