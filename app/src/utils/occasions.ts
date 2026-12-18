// Occasion reminders — pure localStorage, no backend.
// The agent emits <!--remind: Label | YYYY-MM-DD--> and we persist it here.

export interface Occasion {
  id: string;
  label: string;     // "Mum's birthday"
  date: string;      // ISO date "2026-06-20"
  createdAt: string;
  dismissed?: boolean;
}

const KEY = import.meta.env.MODE + '-kapri-occasions';

function read(): Occasion[] {
  try {
    return JSON.parse(localStorage.getItem(KEY) || '[]');
  } catch {
    return [];
  }
}

function write(list: Occasion[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify(list));
  } catch { /* ignore */ }
}

export function addOccasion(label: string, date: string): Occasion {
  const list = read();
  // De-dupe: same label + date
  const existing = list.find(
    (o) => o.label.toLowerCase() === label.toLowerCase() && o.date === date,
  );
  if (existing) {
    existing.dismissed = false;
    write(list);
    return existing;
  }
  const occ: Occasion = {
    id: `occ-${Date.now()}`,
    label: label.trim(),
    date,
    createdAt: new Date().toISOString(),
  };
  write([occ, ...list].slice(0, 20));
  return occ;
}

export function dismissOccasion(id: string) {
  const list = read();
  const occ = list.find((o) => o.id === id);
  if (occ) { occ.dismissed = true; write(list); }
}

export function removeOccasion(id: string) {
  write(read().filter((o) => o.id !== id));
}

export function daysUntil(dateStr: string): number {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const target = new Date(dateStr + 'T00:00:00');
  return Math.round((target.getTime() - today.getTime()) / 86_400_000);
}

// Returns the soonest upcoming, non-dismissed occasion within `window` days
// (including today). Auto-prunes occasions that are more than 1 day past.
export function getUpcomingOccasion(window = 14): Occasion | null {
  const list = read();
  const pruned = list.filter((o) => daysUntil(o.date) >= -1);
  if (pruned.length !== list.length) write(pruned);

  const upcoming = pruned
    .filter((o) => !o.dismissed)
    .map((o) => ({ o, d: daysUntil(o.date) }))
    .filter(({ d }) => d >= 0 && d <= window)
    .sort((a, b) => a.d - b.d);

  return upcoming.length ? upcoming[0].o : null;
}
