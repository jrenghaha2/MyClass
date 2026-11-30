import type { Gender } from '../types/kelasku';

const rawAiApiUrl = String(import.meta.env.VITE_AI_API_URL || '').trim();
const AI_API_BASE = /^https?:\/\//i.test(rawAiApiUrl)
  ? rawAiApiUrl.replace(/\/api(?:\/detect-gender)?\/?$/i, '').replace(/\/+$/, '')
  : '';

export interface DetectGenderResponse {
  results: Record<string, Gender>;
  model?: string;
}

export function normalizeTrainingKey(name: string): string {
  return name.replace(/\s+/g, ' ').trim().toLowerCase().slice(0, 80);
}

/**
 * Selects up to 80 training examples to pass as few-shot context to Gemini AI,
 * prioritizing examples that share word tokens with the names being classified.
 */
function selectRelevantExamples(
  queryNames: string[],
  trainingEntries: Record<string, Gender>
): Array<{ name: string; gender: Gender }> {
  const allEntries = Object.entries(trainingEntries);
  if (allEntries.length === 0) return [];

  const queryTokens = new Set<string>();
  queryNames.forEach((n) => {
    normalizeTrainingKey(n)
      .split(/\s+/)
      .filter((tok) => tok.length >= 2)
      .forEach((tok) => queryTokens.add(tok));
  });

  const scored = allEntries.map(([name, gender], idx) => {
    const tokens = name.split(/\s+/).filter((tok) => tok.length >= 2);
    let overlap = 0;
    for (const tok of tokens) {
      if (queryTokens.has(tok)) overlap++;
    }
    return { name, gender, overlap, idx };
  });

  scored.sort((a, b) => {
    if (b.overlap !== a.overlap) return b.overlap - a.overlap;
    return b.idx - a.idx;
  });

  return scored.slice(0, 80).map(({ name, gender }) => ({ name, gender }));
}

/**
 * Classifies one or more student names into 'male' or 'female':
 * 1. Exact matches in the teacher's learned training map are applied immediately (100% locked).
 * 2. Remaining names are sent to server-side `/api/detect-gender` (Gemini AI) along with
 *    relevant few-shot examples from the teacher's training map so AI adapts to local names.
 */
export async function detectGendersWithGemini(
  names: string[],
  trainingEntries: Record<string, Gender> = {}
): Promise<Record<string, Gender>> {
  const uniqueNames = Array.from(
    new Set(names.map((n) => n.replace(/\s+/g, ' ').trim().slice(0, 80)).filter(Boolean))
  );
  if (uniqueNames.length === 0) return {};

  const resolved: Record<string, Gender> = {};
  const unlearnedNames: string[] = [];

  for (const name of uniqueNames) {
    const learned = trainingEntries[normalizeTrainingKey(name)];
    if (learned === 'male' || learned === 'female') {
      resolved[name] = learned;
    } else {
      unlearnedNames.push(name);
    }
  }

  // If every requested name is already trained by the teacher, return immediately
  if (unlearnedNames.length === 0) {
    return resolved;
  }

  const examples = selectRelevantExamples(unlearnedNames, trainingEntries);
  const endpoint = `${AI_API_BASE}/api/detect-gender`;

  let response: Response;
  try {
    response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ names: unlearnedNames, examples }),
    });
  } catch {
    throw new Error(
      'Tidak bisa terhubung ke server Gemini AI. Pastikan koneksi aktif atau atur secret VITE_AI_API_URL jika memakai GitHub Pages.'
    );
  }

  const contentType = (response.headers.get('content-type') || '').toLowerCase();
  const isJson = contentType.includes('application/json');

  // Guard against SPA HTML fallback (<!doctype html>) on static hosts like GitHub Pages
  if (!isJson) {
    throw new Error(
      'Deteksi Gender AI butuh server backend (tidak jalan di GitHub Pages statis). Deploy backend lalu isi secret VITE_AI_API_URL, atau pilih gender secara manual.'
    );
  }

  let payload: (DetectGenderResponse & { error?: string }) | null = null;
  try {
    payload = (await response.json()) as DetectGenderResponse & { error?: string };
  } catch {
    throw new Error('Respons dari server Gemini AI tidak valid. Silakan coba lagi.');
  }

  if (!response.ok) {
    throw new Error(payload?.error || `Gagal mendeteksi gender (HTTP ${response.status}).`);
  }

  return {
    ...(payload?.results || {}),
    ...resolved,
  };
}
