/**
 * Safe localStorage helpers for lists of PG ids. localStorage can be disabled
 * (private mode) or contain garbage edited by hand, so every read is checked.
 */
const ID_RE = /^[a-f\d]{24}$/i;

export function readIds(key, max = 50) {
  try {
    const parsed = JSON.parse(localStorage.getItem(key) || '[]');
    return Array.isArray(parsed) ? [...new Set(parsed.filter((id) => typeof id === 'string' && ID_RE.test(id)))].slice(0, max) : [];
  } catch {
    return [];
  }
}

export function writeIds(key, ids) {
  try {
    localStorage.setItem(key, JSON.stringify(ids));
  } catch {
    /* storage full or disabled: the in-memory state still works for this visit */
  }
}
