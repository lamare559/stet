import { useEffect } from 'react';
import { RefreshCw } from 'lucide-react';
import { useAiStore } from '../stores/useAiStore';

export function OllamaStatusBar() {
  const status = useAiStore((s) => s.status);
  const models = useAiStore((s) => s.models);
  const selectedModel = useAiStore((s) => s.selectedModel);
  const refreshModels = useAiStore((s) => s.refreshModels);
  const setSelectedModel = useAiStore((s) => s.setSelectedModel);

  useEffect(() => {
    void refreshModels();
  }, [refreshModels]);

  const dotColor =
    status === 'connected' || status === 'generating'
      ? 'bg-[#2C7A7B]'
      : status === 'checking'
        ? 'bg-[#B7791F]'
        : 'bg-[#9E9E97]';

  return (
    <div className="inline-flex items-center gap-1.5 rounded border border-[#E2E2DC] bg-white px-2 py-0.5 text-[11px] text-[#141413]">
      <span className={`h-1.5 w-1.5 rounded-full ${dotColor}`} />
      {status === 'offline' ? (
        <span className="font-mono text-[#6B6B66]">Ollama offline</span>
      ) : models.length > 0 ? (
        <select
          aria-label="Select Ollama model"
          value={selectedModel}
          onChange={(e) => setSelectedModel(e.target.value)}
          className="bg-transparent font-mono text-[11px] text-[#141413] focus:outline-none cursor-pointer"
        >
          {models.map((m) => (
            <option key={m.name} value={m.name}>
              {m.name}
            </option>
          ))}
        </select>
      ) : (
        <span className="font-mono text-[#6B6B66]">
          {status === 'checking' ? 'Checking Ollama…' : 'No models'}
        </span>
      )}
      <button
        type="button"
        onClick={() => void refreshModels()}
        title="Refresh local Ollama models"
        aria-label="Refresh Ollama models"
        className="rounded p-0.5 text-[#6B6B66] hover:text-[#141413] cursor-pointer"
      >
        <RefreshCw className={`h-3 w-3 ${status === 'checking' ? 'animate-spin' : ''}`} />
      </button>
    </div>
  );
}
