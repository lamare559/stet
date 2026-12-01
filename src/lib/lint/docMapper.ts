import type { Node as ProseMirrorNode } from '@tiptap/pm/model';
import type { TextSegmentMap } from '../../types/lint';

export interface MappedDocumentText {
  plainText: string;
  segments: TextSegmentMap[];
}

/**
 * Serializes a ProseMirror document to plain text while preserving a deterministic
 * UTF-16 offset map from plain-text spans back to ProseMirror document positions.
 */
export function extractTextWithMap(doc: ProseMirrorNode): MappedDocumentText {
  const segments: TextSegmentMap[] = [];
  const chunks: string[] = [];
  let textCursor = 0;
  let hasStartedBlock = false;

  doc.descendants((node, pos) => {
    if (node.isTextblock) {
      if (hasStartedBlock) {
        chunks.push('\n\n');
        textCursor += 2;
      }
      hasStartedBlock = true;
      return true;
    }

    if (node.isText && node.text) {
      const len = node.text.length;
      segments.push({
        textStart: textCursor,
        textEnd: textCursor + len,
        pmStart: pos,
        pmEnd: pos + len,
      });
      chunks.push(node.text);
      textCursor += len;
      return false;
    }

    if (node.type.name === 'hardBreak') {
      chunks.push('\n');
      textCursor += 1;
      return false;
    }

    return true;
  });

  return {
    plainText: chunks.join(''),
    segments,
  };
}

/**
 * Maps a plain-text [start, end) UTF-16 span to a ProseMirror { from, to } range.
 * Returns null if the span cannot be mapped cleanly to a non-empty text range.
 */
export function mapTextSpanToPmRange(
  segments: TextSegmentMap[],
  start: number,
  end: number,
): { from: number; to: number } | null {
  if (start >= end || segments.length === 0) return null;

  let from: number | null = null;
  let to: number | null = null;

  for (const seg of segments) {
    if (from === null && start >= seg.textStart && start < seg.textEnd) {
      from = seg.pmStart + (start - seg.textStart);
    }
    if (end > seg.textStart && end <= seg.textEnd) {
      to = seg.pmStart + (end - seg.textStart);
    }
    if (from !== null && to !== null) break;
  }

  if (from === null || to === null || from >= to) return null;
  return { from, to };
}
