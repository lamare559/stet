import { Schema } from '@tiptap/pm/model';
import { describe, expect, it } from 'vitest';
import { extractTextWithMap, mapTextSpanToPmRange } from './docMapper';

const testSchema = new Schema({
  nodes: {
    doc: { content: 'block+' },
    paragraph: { group: 'block', content: 'inline*' },
    text: { group: 'inline' },
    hardBreak: { group: 'inline', inline: true },
  },
  marks: {
    strong: {},
  },
});

describe('docMapper', () => {
  it('maps single paragraph text spans to ProseMirror positions', () => {
    const doc = testSchema.node('doc', null, [
      testSchema.node('paragraph', null, [testSchema.text('This is an test.')]),
    ]);

    const { plainText, segments } = extractTextWithMap(doc);
    expect(plainText).toBe('This is an test.');

    // "an" in "This is an test." is [8, 10) in plainText -> [9, 11) in ProseMirror (paragraph opens at 0, text starts at 1)
    const range = mapTextSpanToPmRange(segments, 8, 10);
    expect(range).toEqual({ from: 9, to: 11 });
  });

  it('handles multiple paragraphs separated by double newlines and inline marks', () => {
    const doc = testSchema.node('doc', null, [
      testSchema.node('paragraph', null, [
        testSchema.text('Hello '),
        testSchema.text('world', [testSchema.mark('strong')]),
      ]),
      testSchema.node('paragraph', null, [testSchema.text('Teh second line.')]),
    ]);

    const { plainText, segments } = extractTextWithMap(doc);
    expect(plainText).toBe('Hello world\n\nTeh second line.');

    const tehStart = plainText.indexOf('Teh');
    const range = mapTextSpanToPmRange(segments, tehStart, tehStart + 3);
    expect(range).not.toBeNull();
    if (range) {
      expect(doc.textBetween(range.from, range.to)).toBe('Teh');
    }
  });

  it('returns null for empty or out-of-bounds spans', () => {
    const doc = testSchema.node('doc', null, [testSchema.node('paragraph', null, [testSchema.text('Hi')])]);
    const { segments } = extractTextWithMap(doc);

    expect(mapTextSpanToPmRange(segments, 1, 1)).toBeNull();
    expect(mapTextSpanToPmRange(segments, 10, 12)).toBeNull();
  });
});
