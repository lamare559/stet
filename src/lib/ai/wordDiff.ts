import type { DiffToken } from '../../types/ai';

function tokenizeWithSpaces(text: string): string[] {
  return text.match(/\S+|\s+/g) ?? [];
}

/**
 * Computes a deterministic word-level diff using LCS over whitespace-preserving tokens.
 */
export function diffWords(original: string, rewritten: string): DiffToken[] {
  if (original === rewritten) {
    return original ? [{ type: 'equal', value: original }] : [];
  }

  const a = tokenizeWithSpaces(original);
  const b = tokenizeWithSpaces(rewritten);
  const m = a.length;
  const n = b.length;

  // Build DP table for LCS
  const dp: Uint32Array[] = Array.from({ length: m + 1 }, () => new Uint32Array(n + 1));
  for (let i = m - 1; i >= 0; i--) {
    for (let j = n - 1; j >= 0; j--) {
      if (a[i] === b[j]) {
        dp[i][j] = dp[i + 1][j + 1] + 1;
      } else {
        dp[i][j] = dp[i + 1][j] >= dp[i][j + 1] ? dp[i + 1][j] : dp[i][j + 1];
      }
    }
  }

  const raw: DiffToken[] = [];
  let i = 0;
  let j = 0;
  while (i < m && j < n) {
    if (a[i] === b[j]) {
      raw.push({ type: 'equal', value: a[i] });
      i++;
      j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      raw.push({ type: 'delete', value: a[i] });
      i++;
    } else {
      raw.push({ type: 'insert', value: b[j] });
      j++;
    }
  }
  while (i < m) raw.push({ type: 'delete', value: a[i++] });
  while (j < n) raw.push({ type: 'insert', value: b[j++] });

  // Merge adjacent tokens of the same type
  const merged: DiffToken[] = [];
  for (const token of raw) {
    const prev = merged[merged.length - 1];
    if (prev && prev.type === token.type) {
      prev.value += token.value;
    } else {
      merged.push({ ...token });
    }
  }

  return merged;
}
