import { describe, expect, it } from 'vitest';
import { diffWords } from './wordDiff';

describe('diffWords', () => {
  it('returns single equal token when strings are identical', () => {
    expect(diffWords('Hello world', 'Hello world')).toEqual([
      { type: 'equal', value: 'Hello world' },
    ]);
  });

  it('highlights word-level insertions and deletions', () => {
    const tokens = diffWords('This is very good text.', 'This is great text.');
    expect(tokens).toEqual([
      { type: 'equal', value: 'This is ' },
      { type: 'delete', value: 'very good' },
      { type: 'insert', value: 'great' },
      { type: 'equal', value: ' text.' },
    ]);
  });
});
