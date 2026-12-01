import type { OllamaModel, RewriteMode, ToneAnalysis } from '../../types/ai';

export const DEFAULT_OLLAMA_URL = 'http://localhost:11434';

const MODE_PROMPTS: Record<RewriteMode, string> = {
  fix_grammar:
    'Fix only spelling, grammar, and punctuation errors in the user text. Preserve the original voice, vocabulary, and structure.',
  concise:
    'Rewrite the user text to be tighter, clearer, and more concise while preserving all key meaning.',
  formal:
    'Rewrite the user text in a crisp, executive, formal tone suitable for professional leadership communication.',
  friendly:
    'Rewrite the user text in a warm, approachable, friendly tone without losing clarity.',
  persuasive:
    'Rewrite the user text to be more compelling, confident, and persuasive while remaining accurate.',
};

export async function fetchOllamaModels(baseUrl = DEFAULT_OLLAMA_URL): Promise<OllamaModel[]> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 3000);
  try {
    const res = await fetch(`${baseUrl}/api/tags`, { signal: controller.signal });
    if (!res.ok) throw new Error(`Ollama returned ${res.status}`);
    const data = (await res.json()) as { models?: OllamaModel[] };
    return Array.isArray(data.models) ? data.models : [];
  } finally {
    clearTimeout(timeout);
  }
}

export interface StreamRewriteOptions {
  baseUrl?: string;
  model: string;
  text: string;
  mode: RewriteMode;
  signal?: AbortSignal;
  onChunk: (accumulated: string) => void;
}

export async function streamRewrite({
  baseUrl = DEFAULT_OLLAMA_URL,
  model,
  text,
  mode,
  signal,
  onChunk,
}: StreamRewriteOptions): Promise<string> {
  const systemPrompt = `${MODE_PROMPTS[mode]} Return ONLY the rewritten text with no commentary, no quotation marks, and no markdown code fences.`;

  const res = await fetch(`${baseUrl}/api/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    signal,
    body: JSON.stringify({
      model,
      stream: true,
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: text },
      ],
    }),
  });

  if (!res.ok || !res.body) {
    throw new Error(`Ollama rewrite failed (${res.status})`);
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let accumulated = '';

  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });

    const lines = buffer.split('\n');
    buffer = lines.pop() ?? '';

    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed) continue;
      const parsed = JSON.parse(trimmed) as { message?: { content?: string }; done?: boolean };
      if (parsed.message?.content) {
        accumulated += parsed.message.content;
        onChunk(accumulated);
      }
    }
  }

  if (buffer.trim()) {
    try {
      const parsed = JSON.parse(buffer.trim()) as { message?: { content?: string } };
      if (parsed.message?.content) {
        accumulated += parsed.message.content;
        onChunk(accumulated);
      }
    } catch {
      // Ignore trailing partial JSON
    }
  }

  return accumulated.trim();
}

export async function detectTone({
  baseUrl = DEFAULT_OLLAMA_URL,
  model,
  text,
  signal,
}: {
  baseUrl?: string;
  model: string;
  text: string;
  signal?: AbortSignal;
}): Promise<ToneAnalysis> {
  const res = await fetch(`${baseUrl}/api/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    signal,
    body: JSON.stringify({
      model,
      stream: false,
      format: 'json',
      messages: [
        {
          role: 'system',
          content:
            'Analyze the tone of the user text. Respond with JSON only: {"primaryTone": "<one-word tone like Direct, Warm, Formal, Urgent, Analytical>", "traits": ["<trait1>", "<trait2>"]}.',
        },
        { role: 'user', content: text },
      ],
    }),
  });

  if (!res.ok) {
    throw new Error(`Tone analysis failed (${res.status})`);
  }

  const data = (await res.json()) as { message?: { content?: string } };
  const content = data.message?.content ?? '{}';
  const parsed = JSON.parse(content) as Partial<ToneAnalysis>;
  return {
    primaryTone: typeof parsed.primaryTone === 'string' ? parsed.primaryTone : 'Neutral',
    traits: Array.isArray(parsed.traits)
      ? parsed.traits.filter((t): t is string => typeof t === 'string').slice(0, 3)
      : [],
  };
}
