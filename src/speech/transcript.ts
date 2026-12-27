/** Puts a new recording under the text that is already there. */
export function join(before: string, added: string): string {
  const a = before.trimEnd();
  const b = added.trimStart();
  return a && b ? `${a}\n\n${b}` : a || b;
}

/** Longest run of text shown as one block; a block that changes is laid out again as a whole. */
const LONG = 600;

/**
 * Cuts text into the blocks the screen shows: its paragraphs, and long ones at the ends of sentences.
 * Text that grows only at its end keeps its earlier blocks.
 */
export function blocks(text: string): string[] {
  const out: string[] = [];
  for (const paragraph of text.split(/\n+/)) {
    let rest = paragraph.trim();
    while (rest.length > LONG) {
      const end = /[.!?؟۔]["»”)]?\s/g;
      end.lastIndex = LONG;
      const found = end.exec(rest);
      if (!found) break;
      const at = found.index + found[0].length;
      out.push(rest.slice(0, at).trimEnd());
      rest = rest.slice(at);
    }
    if (rest) out.push(rest);
  }
  return out;
}

/** Whether a text is written from right to left, by what most of its letters are; null without letters. */
export function isRtlText(text: string): boolean | null {
  const rtl = text.match(/[\u0590-\u08ff\ufb1d-\ufdff\ufe70-\ufefc]/g)?.length ?? 0;
  const all = text.match(/\p{L}/gu)?.length ?? 0;
  return all === 0 ? null : rtl * 2 >= all;
}

export function countWords(text: string): number {
  return text.match(/\S+/g)?.length ?? 0;
}
