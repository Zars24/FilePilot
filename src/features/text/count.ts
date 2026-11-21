// Text statistics. Pure so it can run on every keystroke and be unit tested.
// Characters are counted as code points, so an emoji counts once (not two).
export type TextStats = {
  characters: number;
  charactersNoSpaces: number;
  words: number;
  sentences: number;
  paragraphs: number;
  lines: number;
  readingMinutes: number;
  speakingMinutes: number;
};

const WORDS_PER_MINUTE = 200;
const WORDS_PER_MINUTE_SPOKEN = 130;

export function countText(input: string): TextStats {
  const trimmed = input.trim();
  const words = trimmed ? trimmed.split(/\s+/).length : 0;
  const sentences = input
    .split(/[.!?…]+/)
    .filter((part) => part.trim() !== "").length;

  return {
    characters: Array.from(input).length,
    charactersNoSpaces: Array.from(input.replace(/\s/g, "")).length,
    words,
    sentences,
    paragraphs: input.split(/\n\s*\n/).filter((part) => part.trim() !== "").length,
    lines: input.trim() === "" ? 0 : input.split(/\r\n|\r|\n/).length,
    readingMinutes: round(words / WORDS_PER_MINUTE),
    speakingMinutes: round(words / WORDS_PER_MINUTE_SPOKEN),
  };
}

function round(value: number): number {
  return Math.round(value * 10) / 10;
}