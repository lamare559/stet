import { useEffect, useRef } from 'react';
import { BookPlus, EyeOff } from 'lucide-react';
import type { StetLint } from '../types/lint';

interface HoverFixPopoverProps {
  lint: StetLint | null;
  anchor: DOMRect | null;
  onApplyFix: (lint: StetLint, replacementText: string) => void;
  onAddToDictionary: (word: string) => void;
  onIgnore: (ruleKey: string) => void;
  onClose: () => void;
}

const CATEGORY_LABEL: Record<StetLint['category'], { label: string; dotColor: string }> = {
  spelling: { label: 'Spelling', dotColor: 'bg-[#C84B31]' },
  grammar: { label: 'Grammar', dotColor: 'bg-[#B7791F]' },
  style: { label: 'Style', dotColor: 'bg-[#2B6CB0]' },
  passive: { label: 'Passive Voice', dotColor: 'bg-[#5F6C7B]' },
  wordiness: { label: 'Wordiness', dotColor: 'bg-[#2C7A7B]' },
};

export function HoverFixPopover({
  lint,
  anchor,
  onApplyFix,
  onAddToDictionary,
  onIgnore,
  onClose,
}: HoverFixPopoverProps) {
  const cardRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!lint) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    const handlePointerDown = (e: MouseEvent) => {
      if (cardRef.current && !cardRef.current.contains(e.target as Node)) {
        const target = e.target as HTMLElement | null;
        if (!target?.closest?.('[data-lint-id]')) {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('mousedown', handlePointerDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('mousedown', handlePointerDown);
    };
  }, [lint, onClose]);

  if (!lint || !anchor) return null;

  const meta = CATEGORY_LABEL[lint.category];
  const viewportWidth = typeof window !== 'undefined' ? window.innerWidth : 1024;
  const cardWidth = 288;
  const left = Math.max(12, Math.min(anchor.left, viewportWidth - cardWidth - 12));
  const placeBelow = anchor.bottom + 140 < (typeof window !== 'undefined' ? window.innerHeight : 768);
  const top = placeBelow ? anchor.bottom + 8 : Math.max(12, anchor.top - 8);

  return (
    <div
      ref={cardRef}
      role="dialog"
      aria-label="Writing suggestion"
      style={{
        left: `${left}px`,
        top: `${top}px`,
        transform: placeBelow ? 'none' : 'translateY(-100%)',
      }}
      className="fixed z-50 w-72 rounded-md border border-[#E2E2DC] bg-white p-3 shadow-lg"
    >
      <div className="mb-1.5 flex items-center justify-between">
        <span className="inline-flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wider text-[#6B6B66]">
          <span className={`h-1.5 w-1.5 rounded-full ${meta.dotColor}`} />
          {meta.label}
        </span>
        <span className="font-mono text-[10px] text-[#9E9E97] truncate max-w-[120px]">{lint.originalText}</span>
      </div>

      <p className="mb-2.5 text-xs leading-relaxed text-[#141413]">{lint.message}</p>

      {lint.suggestions.length > 0 && (
        <div className="mb-2.5 flex flex-wrap gap-1.5">
          {lint.suggestions.slice(0, 4).map((suggestion, idx) => (
            <button
              key={`${suggestion.label}-${idx}`}
              type="button"
              onClick={() => onApplyFix(lint, suggestion.replacementText)}
              className="rounded border border-[#141413] bg-[#141413] px-2.5 py-1 text-xs font-medium text-white transition-colors hover:bg-[#2B2B28] cursor-pointer"
            >
              {suggestion.kind === 'remove' ? 'Remove' : suggestion.label}
            </button>
          ))}
        </div>
      )}

      <div className="flex items-center justify-between border-t border-[#EFEFEA] pt-2 text-[11px] text-[#6B6B66]">
        {lint.category === 'spelling' ? (
          <button
            type="button"
            onClick={() => onAddToDictionary(lint.originalText)}
            className="inline-flex items-center gap-1 hover:text-[#141413] cursor-pointer"
          >
            <BookPlus className="h-3 w-3" />
            Add to dictionary
          </button>
        ) : (
          <span />
        )}
        <button
          type="button"
          onClick={() => onIgnore(lint.ruleKey)}
          className="inline-flex items-center gap-1 hover:text-[#141413] cursor-pointer"
        >
          <EyeOff className="h-3 w-3" />
          Ignore
        </button>
      </div>
    </div>
  );
}
