export type LintCategory = 'spelling' | 'grammar' | 'style' | 'passive' | 'wordiness';

export type EnglishDialect = 'American' | 'British' | 'Canadian' | 'Australian';

export interface StetSuggestion {
  label: string;
  replacementText: string;
  kind: 'replace' | 'remove';
}

export interface StetLint {
  id: string;
  source: 'harper' | 'languagetool';
  ruleKey: string;
  category: LintCategory;
  message: string;
  from: number;
  to: number;
  originalText: string;
  suggestions: StetSuggestion[];
}

export interface TextSegmentMap {
  textStart: number;
  textEnd: number;
  pmStart: number;
  pmEnd: number;
}
