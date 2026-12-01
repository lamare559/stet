import { afterEach, describe, expect, it, vi } from 'vitest';
import { fetchOllamaModels, streamRewrite } from './ollamaClient';

describe('ollamaClient', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('fetches local Ollama models from /api/tags', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ models: [{ name: 'llama3.2:latest' }] }),
      }),
    );

    const models = await fetchOllamaModels('http://localhost:11434');
    expect(models).toEqual([{ name: 'llama3.2:latest' }]);
  });

  it('streams NDJSON chunks from /api/chat', async () => {
    const encoder = new TextEncoder();
    const stream = new ReadableStream({
      start(controller) {
        controller.enqueue(encoder.encode('{"message":{"content":"Clear "}}\n'));
        controller.enqueue(encoder.encode('{"message":{"content":"writing."},"done":true}\n'));
        controller.close();
      },
    });

    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        body: stream,
      }),
    );

    const chunks: string[] = [];
    const result = await streamRewrite({
      model: 'llama3.2:latest',
      text: 'Some wordy writing.',
      mode: 'concise',
      onChunk: (acc) => chunks.push(acc),
    });

    expect(chunks).toEqual(['Clear ', 'Clear writing.']);
    expect(result).toBe('Clear writing.');
  });
});
