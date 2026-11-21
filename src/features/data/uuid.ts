// UUID generation. Uses crypto.randomUUID (v4) and builds v7 from random bytes
// plus the current millisecond timestamp so IDs sort by creation time.
export type UuidVersion = "v4" | "v7";

export function randomBytes(length: number): Uint8Array {
  const bytes = new Uint8Array(length);
  crypto.getRandomValues(bytes);
  return bytes;
}

export function uuidV4(): string {
  return crypto.randomUUID();
}

export function uuidV7(): string {
  const bytes = randomBytes(16);
  const now = Date.now();
  // 48-bit big-endian unix milliseconds fill the first six bytes.
  bytes[0] = (now / 2 ** 40) & 0xff;
  bytes[1] = (now / 2 ** 32) & 0xff;
  bytes[2] = (now / 2 ** 24) & 0xff;
  bytes[3] = (now / 2 ** 16) & 0xff;
  bytes[4] = (now / 2 ** 8) & 0xff;
  bytes[5] = now & 0xff;
  bytes[6] = (bytes[6] & 0x0f) | 0x70; // version 7
  bytes[8] = (bytes[8] & 0x3f) | 0x80; // variant 10xx
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

export function generateUuids(count: number, version: UuidVersion, upper = false): string[] {
  const n = Math.max(1, Math.min(500, Math.floor(count)));
  return Array.from({ length: n }, () => {
    const value = version === "v7" ? uuidV7() : uuidV4();
    return upper ? value.toUpperCase() : value;
  });
}