const inr = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 });

/** 8500 → "₹8,500" (Indian digit grouping: ₹1,00,000) */
export const formatRupees = (amount) => (typeof amount === 'number' ? inr.format(amount) : '—');

/** "2026-12-01T…" → "1 Dec 2026" */
export function formatDate(value) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

/** 0 → "today", 1 → "yesterday", 12 → "12 days ago", 75 → "2 months ago" */
export function daysAgoLabel(days) {
  if (typeof days !== 'number') return '';
  if (days <= 0) return 'today';
  if (days === 1) return 'yesterday';
  if (days < 30) return `${days} days ago`;
  if (days < 365) {
    const months = Math.min(Math.floor(days / 30), 11); // 360–364 days is still "11 months", not "0 years"
    return `${months} month${months > 1 ? 's' : ''} ago`;
  }
  const years = Math.floor(days / 365);
  return `${years} year${years > 1 ? 's' : ''} ago`;
}
