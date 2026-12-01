import { useState } from 'react';
import { Plus, Trash2, X } from 'lucide-react';
import type { EnglishDialect } from '../types/lint';

interface DictionaryDrawerProps {
  open: boolean;
  dialect: EnglishDialect;
  words: string[];
  onClose: () => void;
  onDialectChange: (dialect: EnglishDialect) => void;
  onAddWord: (word: string) => void;
  onRemoveWord: (word: string) => void;
}

const DIALECTS: EnglishDialect[] = ['American', 'British', 'Canadian', 'Australian'];

export function DictionaryDrawer({
  open,
  dialect,
  words,
  onClose,
  onDialectChange,
  onAddWord,
  onRemoveWord,
}: DictionaryDrawerProps) {
  const [draftWord, setDraftWord] = useState('');

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = draftWord.trim();
    if (!trimmed) return;
    onAddWord(trimmed);
    setDraftWord('');
  };

  return (
    <div className="fixed inset-0 z-40 flex justify-end bg-black/15 backdrop-blur-[1px]" onClick={onClose}>
      <aside
        className="flex h-full w-full max-w-sm flex-col border-l border-[#E2E2DC] bg-[#F8F8F6] p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-6 flex items-center justify-between border-b border-[#E2E2DC] pb-4">
          <div>
            <h2 className="text-sm font-semibold tracking-tight text-[#141413]">Style & Dictionary</h2>
            <p className="text-xs text-[#6B6B66]">Stored locally on this device.</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dictionary"
            className="rounded p-1 text-[#6B6B66] hover:bg-[#EAEAE4] hover:text-[#141413] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mb-6">
          <label className="mb-2 block font-mono text-[11px] uppercase tracking-wider text-[#6B6B66]">
            English Dialect
          </label>
          <div className="grid grid-cols-2 gap-1.5">
            {DIALECTS.map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => onDialectChange(item)}
                className={`rounded border px-2.5 py-1.5 text-left text-xs font-medium transition-colors cursor-pointer ${
                  dialect === item
                    ? 'border-[#141413] bg-[#141413] text-white'
                    : 'border-[#E2E2DC] bg-white text-[#141413] hover:border-[#B5B5AE]'
                }`}
              >
                {item}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-1 flex-col overflow-hidden">
          <label className="mb-2 block font-mono text-[11px] uppercase tracking-wider text-[#6B6B66]">
            Personal Dictionary ({words.length})
          </label>

          <form onSubmit={handleSubmit} className="mb-3 flex gap-1.5">
            <input
              type="text"
              value={draftWord}
              onChange={(e) => setDraftWord(e.target.value)}
              placeholder="Add custom term or name…"
              className="flex-1 rounded border border-[#E2E2DC] bg-white px-2.5 py-1.5 text-xs text-[#141413] placeholder:text-[#9E9E97] focus:border-[#141413] focus:outline-none"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1 rounded border border-[#141413] bg-[#141413] px-2.5 py-1.5 text-xs font-medium text-white hover:bg-[#2B2B28] cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              Add
            </button>
          </form>

          <div className="flex-1 overflow-y-auto rounded border border-[#E2E2DC] bg-white">
            {words.length === 0 ? (
              <p className="p-4 text-center text-xs text-[#9E9E97]">
                No custom words yet. Click &ldquo;Add to dictionary&rdquo; on any spelling underline.
              </p>
            ) : (
              <ul className="divide-y divide-[#EFEFEA]">
                {words.map((word) => (
                  <li key={word} className="flex items-center justify-between px-3 py-2 text-xs text-[#141413]">
                    <span>{word}</span>
                    <button
                      type="button"
                      onClick={() => onRemoveWord(word)}
                      aria-label={`Remove ${word}`}
                      className="rounded p-1 text-[#9E9E97] hover:bg-[#F4F4F0] hover:text-[#C84B31] cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </aside>
    </div>
  );
}
