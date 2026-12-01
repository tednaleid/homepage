// ABOUTME: Converts between US Eastern wall-clock time and epoch milliseconds, daylight saving included.
// ABOUTME: Also says whether a moment falls in Extended Hours, since Sessions are defined in Eastern time.

export interface EasternParts {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
}

const formatter = new Intl.DateTimeFormat("en-US", {
  timeZone: "America/New_York",
  hourCycle: "h23",
  year: "numeric",
  month: "numeric",
  day: "numeric",
  hour: "numeric",
  minute: "numeric",
});

export function easternParts(epoch: number): EasternParts {
  const parts: Record<string, number> = {};
  for (const part of formatter.formatToParts(epoch)) {
    if (part.type !== "literal") parts[part.type] = Number(part.value);
  }
  return {
    year: parts.year ?? 0,
    month: parts.month ?? 0,
    day: parts.day ?? 0,
    hour: parts.hour ?? 0,
    minute: parts.minute ?? 0,
  };
}

function wallClockAsUtc(parts: EasternParts): number {
  return Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute);
}

function easternOffset(epoch: number): number {
  return wallClockAsUtc(easternParts(epoch)) - Math.floor(epoch / 60_000) * 60_000;
}

/** Month is 1 to 12. Out-of-range days and months roll over as they do in Date.UTC. */
export function easternToEpoch(year: number, month: number, day: number, hour: number, minute: number): number {
  const wallClock = Date.UTC(year, month - 1, day, hour, minute);
  const estimate = wallClock - easternOffset(wallClock);
  return wallClock - easternOffset(estimate);
}

const REGULAR_OPEN_MINUTE = 9 * 60 + 30;
const REGULAR_CLOSE_MINUTE = 16 * 60;

export function isExtendedHours(epoch: number): boolean {
  const { hour, minute } = easternParts(epoch);
  const minuteOfDay = hour * 60 + minute;
  return minuteOfDay < REGULAR_OPEN_MINUTE || minuteOfDay >= REGULAR_CLOSE_MINUTE;
}
