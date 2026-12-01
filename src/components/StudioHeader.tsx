import { BookOpen } from 'lucide-react';
import { StetMark } from '@suite-system';
import { OllamaStatusBar } from './OllamaStatusBar';

interface StudioHeaderProps {
  wordCount: number;
  charCount: number;
  lintCount: number;
  lintTimeMs: number | null;
  isLinterReady: boolean;
  dictionaryCount: number;
  onOpenDictionary: () => void;
}

export function StudioHeader({
  wordCount,
  charCount,
  lintCount,
  lintTimeMs,
  isLinterReady,
  dictionaryCount,
  onOpenDictionary,
}: StudioHeaderProps) {
  const readingMinutes = Math.max(1, Math.ceil(wordCount / 200));

  return (
    <header className="sticky top-0 z-30 border-b border-[#E2E2DC] bg-[#F8F8F6]/90 backdrop-blur-sm">
      <div className="mx-auto flex h-12 max-w-4xl items-center justify-between px-6">
        <div className="flex items-center gap-2.5">
          <StetMark size={20} className="text-[#141413]" />
          <span className="text-sm font-semibold tracking-tight text-[#141413]">Stet</span>
          <span className="rounded border border-[#E2E2DC] bg-white px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-wider text-[#6B6B66]">
            {isLinterReady ? 'Local WASM' : 'Loading…'}
          </span>
        </div>

        <div className="flex items-center gap-5 text-xs text-[#6B6B66]">
          <div className="hidden items-center gap-3 sm:flex font-mono text-[11px]">
            <span>{wordCount} words</span>
            <span className="text-[#D4D4CD]">·</span>
            <span>{charCount} chars</span>
            <span className="text-[#D4D4CD]">·</span>
            <span>{wordCount === 0 ? '0 min' : `${readingMinutes} min read`}</span>
            {lintTimeMs !== null && (
              <>
                <span className="text-[#D4D4CD]">·</span>
                <span title="Last harper.js lint duration">{lintTimeMs.toFixed(1)} ms</span>
              </>
            )}
          </div>

          <OllamaStatusBar />

          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 font-mono text-[11px] ${
              lintCount === 0
                ? 'border-[#E2E2DC] bg-white text-[#6B6B66]'
                : 'border-[#C84B31]/30 bg-[#C84B31]/5 text-[#C84B31]'
            }`}
          >
            <span className={`h-1.5 w-1.5 rounded-full ${lintCount === 0 ? 'bg-[#2C7A7B]' : 'bg-[#C84B31]'}`} />
            {lintCount} {lintCount === 1 ? 'issue' : 'issues'}
          </span>

          <button
            type="button"
            onClick={onOpenDictionary}
            className="inline-flex items-center gap-1.5 rounded border border-[#E2E2DC] bg-white px-2.5 py-1 text-xs font-medium text-[#141413] transition-colors hover:border-[#141413] cursor-pointer"
          >
            <BookOpen className="h-3.5 w-3.5 text-[#6B6B66]" />
            <span>Dictionary</span>
            {dictionaryCount > 0 && (
              <span className="font-mono text-[10px] text-[#6B6B66]">({dictionaryCount})</span>
            )}
          </button>
        </div>
      </div>
    </header>
  );
}
