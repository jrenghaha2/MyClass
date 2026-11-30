import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

interface ApiRequest {
  method?: string;
  headers: Record<string, string | string[] | undefined>;
  body?: unknown;
}

interface ApiResponse {
  setHeader(name: string, value: string): void;
  status(code: number): ApiResponse;
  json(body: unknown): void;
  end(): void;
}

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function isTransientDemandError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return msg.includes('503') || msg.includes('UNAVAILABLE') || msg.includes('high demand');
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function classifyNamesWithGemini(
  ai: GoogleGenAI,
  cleanedNames: string[]
): Promise<{ results: Record<string, 'male' | 'female'>; model: string }> {
  const prompt = `Tentukan jenis kelamin ("male" atau "female") untuk setiap nama siswa berikut (banyak di antaranya nama Indonesia, Arab, Jawa, Sunda, Bali, Jepang, atau internasional). Jawab setiap nama secara akurat berdasarkan konteks budaya nama.\n\nDaftar nama:\n${cleanedNames.map((n, i) => `${i + 1}. ${n}`).join('\n')}`;

  const schema = {
    type: Type.ARRAY,
    items: {
      type: Type.OBJECT,
      properties: {
        name: { type: Type.STRING, description: 'Exact student name from the input list.' },
        gender: {
          type: Type.STRING,
          description: 'Strictly "male" or "female".',
        },
      },
      required: ['name', 'gender'],
    },
  };

  const attempts: Array<{ model: string; thinkingLevel: ThinkingLevel; delayBeforeMs: number }> = [
    { model: 'gemini-4-hydrogen', thinkingLevel: ThinkingLevel.LOW, delayBeforeMs: 0 },
    { model: 'gemini-4-hydrogen', thinkingLevel: ThinkingLevel.LOW, delayBeforeMs: 900 },
    { model: 'gemini-3.1-flash-lite', thinkingLevel: ThinkingLevel.MINIMAL, delayBeforeMs: 400 },
  ];

  let lastError: unknown = null;

  for (const attempt of attempts) {
    if (attempt.delayBeforeMs > 0) {
      await sleep(attempt.delayBeforeMs);
    }
    try {
      const response = await ai.models.generateContent({
        model: attempt.model,
        contents: prompt,
        config: {
          systemInstruction:
            'You are a precise name-gender classifier for school classroom rosters (especially Indonesian, Javanese, Sundanese, Arabic, and international student names). For every input name, return exactly the original name string and its most likely gender as strictly "male" or "female".',
          thinkingConfig: { thinkingLevel: attempt.thinkingLevel },
          responseMimeType: 'application/json',
          responseSchema: schema,
        },
      });

      const rawText = (response.text ?? '[]').trim();
      const parsed = JSON.parse(rawText) as Array<{ name?: string; gender?: string }>;
      const results: Record<string, 'male' | 'female'> = {};

      const lookupByLower = new Map<string, string>();
      cleanedNames.forEach((n) => lookupByLower.set(n.toLowerCase(), n));

      if (Array.isArray(parsed)) {
        for (const item of parsed) {
          if (!item || typeof item.name !== 'string' || typeof item.gender !== 'string') continue;
          const g = item.gender.trim().toLowerCase();
          if (g !== 'male' && g !== 'female') continue;
          const canonical = lookupByLower.get(item.name.trim().toLowerCase()) || item.name.trim();
          results[canonical] = g;
        }
      }

      return { results, model: attempt.model };
    } catch (err) {
      lastError = err;
      if (!isTransientDemandError(err)) {
        throw err;
      }
    }
  }

  throw lastError;
}

export default async function handler(req: ApiRequest, res: ApiResponse) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return;
  }

  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Metode tidak diizinkan. Gunakan POST.' });
    return;
  }

  let parsedBody: Record<string, unknown> = {};
  if (typeof req.body === 'string') {
    try {
      parsedBody = JSON.parse(req.body) as Record<string, unknown>;
    } catch {
      res.status(400).json({ error: 'Format JSON tidak valid.' });
      return;
    }
  } else if (req.body && typeof req.body === 'object') {
    parsedBody = req.body as Record<string, unknown>;
  }

  const rawNames = parsedBody.names;
  if (!Array.isArray(rawNames) || rawNames.length === 0) {
    res.status(400).json({ error: 'Daftar nama siswa harus berupa array yang tidak kosong.' });
    return;
  }

  const cleanedNames = Array.from(
    new Set(
      rawNames
        .filter((n): n is string => typeof n === 'string')
        .map((n) => n.trim().slice(0, 80))
        .filter(Boolean)
    )
  ).slice(0, 100);

  if (cleanedNames.length === 0) {
    res.status(400).json({ error: 'Tidak ada nama valid untuk dianalisis.' });
    return;
  }

  const ai = getGeminiClient();
  if (!ai) {
    res.status(503).json({
      error:
        'GEMINI_API_KEY belum dikonfigurasi di server backend. Tambahkan GEMINI_API_KEY di Environment Variables lalu redeploy.',
    });
    return;
  }

  try {
    const { results, model } = await classifyNamesWithGemini(ai, cleanedNames);
    res.status(200).json({ results, model });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Gagal menghubungi Gemini AI.';
    console.error('[Vercel API /detect-gender] Error:', err);
    if (isTransientDemandError(err)) {
      res.status(503).json({
        error: 'Server Gemini AI sedang padat sementara. Silakan coba klik Deteksi AI lagi beberapa detik lagi.',
      });
      return;
    }
    if (message.includes('429') || message.includes('RESOURCE_EXHAUSTED')) {
      res.status(429).json({
        error: 'Kuota Gemini AI sedang penuh sementara. Coba lagi sebentar lagi.',
      });
      return;
    }
    if (message.includes('403') || message.includes('API_KEY_INVALID')) {
      res.status(403).json({
        error: 'API key Gemini tidak valid atau tidak memiliki izin. Periksa GEMINI_API_KEY di Environment Variables.',
      });
      return;
    }
    res.status(502).json({
      error: 'Gemini AI gagal memproses permintaan saat ini. Silakan coba lagi.',
    });
  }
}
