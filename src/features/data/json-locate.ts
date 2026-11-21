/**
 * Locate the first structural error in JSON text. Only called after
 * `JSON.parse` has already failed, so it never runs on valid input. V8 no longer
 * reports an offset in its message, and a line number is what people need.
 */
export function jsonErrorOffset(text: string): number | null {
  let i = 0;

  const ws = () => {
    while (i < text.length && " \t\n\r".includes(text[i])) i++;
  };
  const fail = (): never => {
    throw i;
  };

  const value = (): void => {
    ws();
    const ch = text[i];
    if (ch === "{") return object();
    if (ch === "[") return array();
    if (ch === '"') return string();
    if (ch === "-" || (ch >= "0" && ch <= "9")) return number();
    if (text.startsWith("true", i)) return void (i += 4);
    if (text.startsWith("false", i)) return void (i += 5);
    if (text.startsWith("null", i)) return void (i += 4);
    fail();
  };

  const object = (): void => {
    i++; // {
    ws();
    if (text[i] === "}") return void i++;
    for (;;) {
      ws();
      if (text[i] !== '"') fail();
      string();
      ws();
      if (text[i] !== ":") fail();
      i++;
      value();
      ws();
      if (text[i] === ",") {
        i++;
        continue;
      }
      if (text[i] === "}") return void i++;
      fail();
    }
  };

  const array = (): void => {
    i++; // [
    ws();
    if (text[i] === "]") return void i++;
    for (;;) {
      value();
      ws();
      if (text[i] === ",") {
        i++;
        continue;
      }
      if (text[i] === "]") return void i++;
      fail();
    }
  };

  const string = (): void => {
    i++; // opening quote
    while (i < text.length) {
      const ch = text[i];
      if (ch === '"') return void i++;
      if (ch === "\\") {
        i += 2;
        continue;
      }
      if (ch === "\n") fail();
      i++;
    }
    fail();
  };

  const number = (): void => {
    const start = i;
    if (text[i] === "-") i++;
    while (i < text.length && text[i] >= "0" && text[i] <= "9") i++;
    if (text[i] === ".") {
      i++;
      while (i < text.length && text[i] >= "0" && text[i] <= "9") i++;
    }
    if (text[i] === "e" || text[i] === "E") {
      i++;
      if (text[i] === "+" || text[i] === "-") i++;
      while (i < text.length && text[i] >= "0" && text[i] <= "9") i++;
    }
    if (i === start) fail();
  };

  try {
    value();
    ws();
    if (i !== text.length) return i;
    return null;
  } catch (offset) {
    return typeof offset === "number" ? offset : null;
  }
}

export function offsetToLineColumn(text: string, offset: number): { line: number; column: number } {
  const before = text.slice(0, offset);
  const line = before.split("\n").length;
  return { line, column: offset - before.lastIndexOf("\n") };
}