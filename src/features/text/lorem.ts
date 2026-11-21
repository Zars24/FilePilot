// Lorem ipsum generator. Uses the classic opening words so the first sentence
// reads like the familiar placeholder, then random filler.
const WORDS =
  "lorem ipsum dolor sit amet consectetur adipiscing elit sed do eiusmod tempor incididunt ut labore et dolore magna aliqua enim ad minim veniam quis nostrud exercitation ullamco laboris nisi aliquip ex ea commodo consequat duis aute irure in reprehenderit voluptate velit esse cillum eu fugiat nulla pariatur excepteur sint occaecat cupidatat non proident sunt culpa qui officia deserunt mollit anim id est laborum".split(
    " ",
  );

const CLASSIC = "Lorem ipsum dolor sit amet, consectetur adipiscing elit.".split(" ");

export type LoremOptions = {
  unit: "paragraphs" | "sentences" | "words";
  count: number;
  startWithClassic: boolean;
};

export function generateLorem(opts: LoremOptions): string {
  const count = Math.max(1, Math.min(500, Math.floor(opts.count)));

  if (opts.unit === "words") {
    const words = Array.from({ length: count }, () => pick(WORDS));
    return opts.startWithClassic
      ? [...CLASSIC.slice(0, Math.min(count, CLASSIC.length)), ...words.slice(CLASSIC.length)]
          .slice(0, count)
          .join(" ")
      : words.join(" ");
  }

  if (opts.unit === "sentences") {
    const sentences = Array.from({ length: count }, (_, i) =>
      i === 0 && opts.startWithClassic ? CLASSIC.join(" ") : sentence(),
    );
    return sentences.join(" ");
  }

  const paragraphs = Array.from({ length: count }, (_, p) => {
    if (p === 0 && opts.startWithClassic) return `${CLASSIC.join(" ")} ${sentence()}`;
    const size = 3 + Math.floor(Math.random() * 3);
    return Array.from({ length: size }, sentence).join(" ");
  });
  return paragraphs.join("\n\n");
}

function sentence(): string {
  const size = 8 + Math.floor(Math.random() * 8);
  const words = Array.from({ length: size }, () => pick(WORDS));
  const comma = 4 + Math.floor(Math.random() * 4);
  return `${capitalize(words.slice(0, comma).join(" "))}, ${words.slice(comma).join(" ")}.`;
}

function pick(list: readonly string[]): string {
  return list[Math.floor(Math.random() * list.length)];
}

function capitalize(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1);
}