/**
 * Only allow redirects to our own pages. Prevents "open redirect" tricks like
 *   /login?next=https://evil.com   or   ?next=//evil.com   or   ?next=/\evil.com
 * (browsers treat a backslash like a slash, so "/\evil.com" means "//evil.com").
 */
export function safeNext(next) {
  if (typeof next !== 'string' || !next.startsWith('/')) return '/';
  if (next.startsWith('//') || next.includes('\\') || /[\u0000-\u001f]/.test(next)) return '/';
  return next;
}
