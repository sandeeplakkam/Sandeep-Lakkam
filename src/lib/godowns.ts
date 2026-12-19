import type { Worksite } from '../types/kaamnear.ts';

export const DEFAULT_GODOWNS: readonly string[] = [
  'Main Location',
  'Hyderabad Central Godown',
  'Bhiwandi Hub Godown',
  'Bengaluru Peenya Godown',
  'Chennai Redhills Godown',
  'Delhi Bawana Godown',
  'Mumbai Panvel Godown',
  'Pune Chakan Godown',
  'Kolkata Dhulagarh Godown',
];

const CUSTOM_GODOWNS_KEY = 'dailyjobs_custom_godowns_v1';

export function loadCustomGodowns(): string[] {
  try {
    const raw = localStorage.getItem(CUSTOM_GODOWNS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((g): g is string => typeof g === 'string' && g.trim().length > 0)
      : [];
  } catch {
    return [];
  }
}

export function saveCustomGodown(name: string): string[] {
  const clean = name.trim().slice(0, 80);
  const existing = loadCustomGodowns();
  if (!clean) return existing;
  if (existing.some((g) => g.toLowerCase() === clean.toLowerCase())) {
    return existing;
  }
  const next = [clean, ...existing].slice(0, 40);
  try {
    localStorage.setItem(CUSTOM_GODOWNS_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage errors
  }
  return next;
}

export function getAvailableGodowns(worksites: Worksite[] = []): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  const push = (val: string) => {
    const clean = val.trim();
    if (!clean) return;
    const key = clean.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    out.push(clean);
  };
  for (const g of loadCustomGodowns()) push(g);
  for (const ws of worksites) {
    if (ws.businessName) push(`${ws.businessName} Godown`);
  }
  for (const g of DEFAULT_GODOWNS) push(g);
  return out;
}
