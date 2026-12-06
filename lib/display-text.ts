const emDashes = /[ \t]*(?:(?:\u2014|&mdash;|&#0*8212;|&#x0*2014;)[ \t]*)+/gi;

export function displayText(text: string): string {
  return text.replace(emDashes, (match: string, offset: number) => {
    const before = text[offset - 1] ?? "";
    const after = text[offset + match.length] ?? "";

    if (!before.trim() || !after.trim() || /[([{“‘]/.test(before) || /[,.!?;:)\]}”’]/.test(after)) {
      return "";
    }

    return /[,.!?;:]/.test(before) ? " " : ", ";
  });
}
