export type RewriteMode = 'fix_grammar' | 'concise' | 'formal' | 'friendly' | 'persuasive';

export type OllamaStatus = 'checking' | 'connected' | 'offline' | 'generating';

export interface OllamaModel {
  name: string;
  size?: number;
  modified_at?: string;
}

export interface ToneAnalysis {
  primaryTone: string;
  traits: string[];
}

export interface DiffToken {
  type: 'equal' | 'insert' | 'delete';
  value: string;
}

export const REWRITE_MODES: Array<{ id: RewriteMode; label: string; shortLabel: string }> = [
  { id: 'fix_grammar', label: 'Fix Grammar Only', shortLabel: 'Fix Grammar' },
  { id: 'concise', label: 'Concise', shortLabel: 'Concise' },
  { id: 'formal', label: 'Executive / Formal', shortLabel: 'Formal' },
  { id: 'friendly', label: 'Friendly', shortLabel: 'Friendly' },
  { id: 'persuasive', label: 'Persuasive', shortLabel: 'Persuasive' },
];
