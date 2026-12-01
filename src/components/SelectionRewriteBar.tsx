import { useMemo } from 'react';
import { Check, Sparkles, X } from 'lucide-react';
import { diffWords } from '../lib/ai/wordDiff';
import { useAiStore } from '../stores/useAiStore';
import { REWRITE_MODES, type RewriteMode } from '../types/ai';

interface SelectionRewriteBarProps {
  selectedText: string;
  selectionRange: { from: number; to: number } | null;
  anchor: { left: number; top: number } | null;
  onAcceptRewrite: (range: { from: number; to: number }, text: string) => void;
  onDismiss: () => void;
}

export function SelectionRewriteBar({
  selectedText,
  selectionRange,
  anchor,
  onAcceptRewrite,
  onDismiss,
}: SelectionRewriteBarProps) {
  const status = useAiStore((s) => s.status);
  const activeMode = useAiStore((s) => s.activeMode);
  const originalText = useAiStore((s) => s.originalText);
  const rewrittenText = useAiStore((s) => s.rewrittenText);
  const toneAnalysis = useAiStore((s) => s.toneAnalysis);
  const error = useAiStore((s) => s.error);

  const runRewrite = useAiStore((s) => s.runRewrite);
  const runToneCheck = useAiStore((s) => s.runToneCheck);
  const cancelGeneration = useAiStore((s) => s.cancelGeneration);
  const resetRewrite = useAiStore((s) => s.resetRewrite);

  const diffTokens = useMemo(() => {
    if (!rewrittenText || !originalText) return [];
    return diffWords(originalText, rewrittenText);
  }, [originalText, rewrittenText]);

  if (!selectionRange || !anchor || !selectedText.trim()) return null;

  const viewportWidth = typeof window !== 'undefined' ? window.innerWidth : 1024;
  const barWidth = activeMode || rewrittenText || toneAnalysis || error ? 440 : 420;
  const left = Math.max(12, Math.min(anchor.left, viewportWidth - barWidth - 12));
  const top = Math.max(56, anchor.top - 10);

  const handleModeClick = (mode: RewriteMode) => {
    void runRewrite(selectedText, mode);
  };

  const handleClose = () => {
    resetRewrite();
    onDismiss();
  };

  return (
    <div
      style={{
        left: `${left}px`,
        top: `${top}px`,
        transform: 'translateY(-100%)',
      }}
      className="fixed z-40 w-[430px] max-w-[calc(100vw-24px)] rounded-md border border-[#E2E2DC] bg-white shadow-lg"
    >
      {/* Mode Action Row */}
      <div className="flex flex-wrap items-center gap-1 border-b border-[#EFEFEA] px-2 py-1.5">
        <Sparkles className="mr-0.5 h-3.5 w-3.5 text-[#C84B31]" />
        {REWRITE_MODES.map((mode) => (
          <button
            key={mode.id}
            type="button"
            disabled={status === 'offline'}
            onClick={() => handleModeClick(mode.id)}
            className={`rounded px-2 py-1 text-[11px] font-medium transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
              activeMode === mode.id
                ? 'bg-[#141413] text-white'
                : 'text-[#141413] hover:bg-[#F2F2EE]'
            }`}
          >
            {mode.shortLabel}
          </button>
        ))}

        <button
          type="button"
          disabled={status === 'offline'}
          onClick={() => void runToneCheck(selectedText)}
          className="ml-auto rounded border border-[#E2E2DC] px-2 py-1 text-[11px] font-medium text-[#6B6B66] hover:border-[#141413] hover:text-[#141413] cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
        >
          Tone
        </button>

        <button
          type="button"
          onClick={handleClose}
          aria-label="Close rewrite toolbar"
          className="rounded p-1 text-[#9E9E97] hover:text-[#141413] cursor-pointer"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Tone Badges */}
      {toneAnalysis && (
        <div className="flex flex-wrap items-center gap-1.5 border-b border-[#EFEFEA] bg-[#FAFAF8] px-3 py-2 text-[11px]">
          <span className="font-mono uppercase tracking-wider text-[#6B6B66]">Tone:</span>
          <span className="rounded bg-[#141413] px-2 py-0.5 font-medium text-white">
            {toneAnalysis.primaryTone}
          </span>
          {toneAnalysis.traits.map((trait) => (
            <span
              key={trait}
              className="rounded border border-[#E2E2DC] bg-white px-2 py-0.5 text-[#6B6B66]"
            >
              {trait}
            </span>
          ))}
        </div>
      )}

      {/* Error State */}
      {error && (
        <div className="px-3 py-2 text-xs text-[#C84B31]">{error}</div>
      )}

      {/* Streaming / Diff Preview */}
      {(status === 'generating' || rewrittenText) && (
        <div className="p-3">
          <div className="mb-2.5 max-h-44 overflow-y-auto rounded border border-[#EFEFEA] bg-[#FAFAF8] p-2.5 text-xs leading-relaxed text-[#141413]">
            {rewrittenText ? (
              diffTokens.map((token, idx) => {
                if (token.type === 'delete') {
                  return (
                    <span
                      key={idx}
                      className="bg-[#C84B31]/10 text-[#C84B31] line-through"
                    >
                      {token.value}
                    </span>
                  );
                }
                if (token.type === 'insert') {
                  return (
                    <span
                      key={idx}
                      className="bg-[#2C7A7B]/12 text-[#1D5C5D] font-medium"
                    >
                      {token.value}
                    </span>
                  );
                }
                return <span key={idx}>{token.value}</span>;
              })
            ) : (
              <span className="font-mono text-[11px] text-[#6B6B66]">Generating local rewrite…</span>
            )}
          </div>

          <div className="flex items-center justify-end gap-2">
            {status === 'generating' ? (
              <button
                type="button"
                onClick={cancelGeneration}
                className="rounded border border-[#E2E2DC] px-2.5 py-1 text-xs text-[#6B6B66] hover:text-[#141413] cursor-pointer"
              >
                Stop
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={resetRewrite}
                  className="rounded border border-[#E2E2DC] px-2.5 py-1 text-xs text-[#6B6B66] hover:text-[#141413] cursor-pointer"
                >
                  Discard
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onAcceptRewrite(selectionRange, rewrittenText);
                    resetRewrite();
                  }}
                  className="inline-flex items-center gap-1 rounded border border-[#141413] bg-[#141413] px-2.5 py-1 text-xs font-medium text-white hover:bg-[#2B2B28] cursor-pointer"
                >
                  <Check className="h-3.5 w-3.5" />
                  Apply Rewrite
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
