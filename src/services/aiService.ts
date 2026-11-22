import type { Gender } from '../types/kelasku';

const rawAiApiUrl = String(import.meta.env.VITE_AI_API_URL || '').trim();
const AI_API_BASE = /^https?:\/\//i.test(rawAiApiUrl) ? rawAiApiUrl.replace(/\/+$/, '') : '';

export interface DetectGenderResponse {
  results: Record<string, Gender>;
  model?: string;
}

/**
 * Calls server-side `/api/detect-gender` (powered by Gemini AI) to classify
 * one or more student names into 'male' or 'female'.
 * Never embeds API keys in the browser.
 */
export async function detectGendersWithGemini(names: string[]): Promise<Record<string, Gender>> {
  const uniqueNames = Array.from(
    new Set(names.map((n) => n.trim().slice(0, 80)).filter(Boolean))
  );
  if (uniqueNames.length === 0) return {};

  const endpoint = `${AI_API_BASE}/api/detect-gender`;
  let response: Response;
  try {
    response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ names: uniqueNames }),
    });
  } catch {
    throw new Error(
      'Tidak bisa terhubung ke server Gemini AI. Pastikan koneksi aktif atau atur VITE_AI_API_URL jika hosting statis.'
    );
  }

  const contentType = (response.headers.get('content-type') || '').toLowerCase();
  const isJson = contentType.includes('application/json');

  // Guard against SPA HTML fallback (<!doctype html>) on static hosts like GitHub Pages
  if (!isJson) {
    throw new Error(
      'Endpoint Gemini AI (/api/detect-gender) tidak tersedia di hosting statis. Kamu tetap bisa memilih gender secara manual.'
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

  return payload?.results || {};
}
