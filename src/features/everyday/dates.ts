// Calendar maths for the age and date tools. All arithmetic runs on UTC midnight
// so a local time zone can never shift a date by one day. Month and year steps
// clamp to the last valid day (31 Jan + 1 month = 28/29 Feb), which is what a
// date calculator should show.

export type Ymd = { y: number; m: number; d: number };

const DAY_MS = 86_400_000;

export function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

export function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

/** Parse `YYYY-MM-DD` into a real calendar date, or null when it does not exist. */
export function parseYmd(value: string): Ymd | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
  if (!match) return null;
  const y = Number(match[1]);
  const m = Number(match[2]);
  const d = Number(match[3]);
  if (y < 1 || y > 9999 || m < 1 || m > 12) return null;
  if (d < 1 || d > daysInMonth(y, m)) return null;
  return { y, m, d };
}

export function toDate(ymd: Ymd): Date {
  return new Date(Date.UTC(ymd.y, ymd.m - 1, ymd.d));
}

export function fromDate(date: Date): Ymd {
  return { y: date.getUTCFullYear(), m: date.getUTCMonth() + 1, d: date.getUTCDate() };
}

export function toIso(ymd: Ymd): string {
  const pad = (n: number, width = 2) => String(n).padStart(width, "0");
  return `${pad(ymd.y, 4)}-${pad(ymd.m)}-${pad(ymd.d)}`;
}

export function compare(a: Ymd, b: Ymd): number {
  return toDate(a).getTime() - toDate(b).getTime();
}

export function addDays(ymd: Ymd, days: number): Ymd {
  const date = toDate(ymd);
  date.setUTCDate(date.getUTCDate() + days);
  return fromDate(date);
}

/** Add months with day clamping: 31 Jan + 1 month = 28 Feb (29 in a leap year). */
export function addMonths(ymd: Ymd, months: number): Ymd {
  const total = ymd.y * 12 + (ymd.m - 1) + months;
  const y = Math.floor(total / 12);
  const m = total - y * 12 + 1;
  return { y, m, d: Math.min(ymd.d, daysInMonth(y, m)) };
}

export function addYears(ymd: Ymd, years: number): Ymd {
  const y = ymd.y + years;
  return { y, m: ymd.m, d: Math.min(ymd.d, daysInMonth(y, ymd.m)) };
}

export function diffDays(from: Ymd, to: Ymd): number {
  return Math.round((toDate(to).getTime() - toDate(from).getTime()) / DAY_MS);
}

export type YmdDiff = { years: number; months: number; days: number; totalDays: number };

/**
 * Whole years/months/days between two dates. Anchored on the earlier date so the
 * month-end cases stay sane: 31 Jan → 1 Mar is 1 month 1 day, never 1 month -2 days.
 */
export function diffYmd(from: Ymd, to: Ymd): YmdDiff | null {
  if (compare(from, to) > 0) return null;

  let years = to.y - from.y;
  if (compare(addYears(from, years), to) > 0) years -= 1;

  let months = 0;
  while (months < 12 && compare(addMonths(addYears(from, years), months + 1), to) <= 0) months += 1;

  const anchor = addMonths(addYears(from, years), months);
  return { years, months, days: diffDays(anchor, to), totalDays: diffDays(from, to) };
}

export type Birthday = { date: Ymd; daysAway: number; turning: number; clamped: boolean };

/** Next birthday on or after `ref`. 29 Feb falls on 28 Feb in a common year. */
export function nextBirthday(birth: Ymd, ref: Ymd): Birthday {
  let year = ref.y;
  let candidate = addYears(birth, year - birth.y);
  if (compare(candidate, ref) < 0) {
    year += 1;
    candidate = addYears(birth, year - birth.y);
  }
  return {
    date: candidate,
    daysAway: diffDays(ref, candidate),
    turning: year - birth.y,
    clamped: birth.m === 2 && birth.d === 29 && !isLeapYear(year),
  };
}

/** Weekdays (Mon–Fri) in the range, inclusive. Public holidays are not known. */
export function workingDays(from: Ymd, to: Ymd): number {
  const [start, end] = compare(from, to) <= 0 ? [from, to] : [to, from];
  let count = 0;
  const cursor = toDate(start);
  const last = toDate(end).getTime();
  while (cursor.getTime() <= last) {
    const day = cursor.getUTCDay();
    if (day !== 0 && day !== 6) count += 1;
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  return count;
}

export function formatDate(ymd: Ymd, locale: string, style: "short" | "long" = "long"): string {
  return new Intl.DateTimeFormat(locale === "id" ? "id-ID" : "en-GB", {
    timeZone: "UTC",
    ...(style === "long"
      ? { weekday: "long" as const, day: "numeric", month: "long", year: "numeric" }
      : { day: "numeric", month: "short", year: "numeric" }),
  }).format(toDate(ymd));
}

export function todayYmd(): Ymd {
  const now = new Date();
  return { y: now.getFullYear(), m: now.getMonth() + 1, d: now.getDate() };
}

/** Local-time `YYYY-MM-DD`, for prefilling a date input. */
export function todayInput(): string {
  return toIso(todayYmd());
}
