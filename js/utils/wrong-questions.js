function attemptCount(entry) {
  return Number.isInteger(entry.wrongCount) && entry.wrongCount > 0 ? entry.wrongCount : 1;
}

/** 按题型和题号合并错题，旧记录的一次错题按一次计。 */
export function mergeWrongQuestions(existing, incoming = []) {
  const merged = new Map();
  const list = Array.isArray(existing) ? existing : [];

  for (const item of [...list, ...incoming]) {
    if (!item) continue;
    const key = JSON.stringify([item.type, item.id]);
    const previous = merged.get(key);
    merged.set(key, previous
      ? { ...previous, ...item, wrongCount: attemptCount(previous) + attemptCount(item) }
      : item);
  }

  return [...merged.values()];
}
