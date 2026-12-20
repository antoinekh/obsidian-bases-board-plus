const DAY = 86400000;

// Bases date values hold a Date; a text property can still hold YYYY-MM-DD.
export function dateOf(value) {
  if (typeof value?.date?.getTime === 'function') return value.date;
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(typeof value?.data === 'string' ? value.data : '');
  return match ? new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3])) : null;
}
// Calendar days in local time, so a time of day or a daylight saving change does not shift the count.
export function daysUntil(date, now) {
  return Math.round((Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) - Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())) / DAY);
}
export function delayText(days) {
  if (days === 0) return 'today';
  if (days === 1) return 'tomorrow';
  if (days === -1) return 'yesterday';
  return days > 0 ? `in ${days} days` : `${-days} days ago`;
}
export const DueState = Object.freeze({ LATE: 'late', SOON: 'soon', LATER: 'later' });
export function dueState(days, soonDays) {
  if (days <= 0) return DueState.LATE;
  return days <= soonDays ? DueState.SOON : DueState.LATER;
}
