// ABOUTME: Chooses the time labels drawn under each chart so the scale can be read without hovering.
// ABOUTME: The origin is always labelled, followed by calendar marks spaced far enough apart to stay legible.
import { easternParts, easternToEpoch } from "./easternTime";
import type { Period } from "./period";
import { position, type Timeline } from "./timeline";

export interface AxisTick {
  position: number;
  label: string;
}

interface Mark {
  time: number;
  label: string;
}

const MIN_SPACING = 0.1;
const SAME_PLACE = 0.005;
const LAST_LABELLED_POSITION = 0.95;

const eastern = (options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", ...options });
const dayLabel = eastern({ month: "short", day: "numeric" });
const monthLabel = eastern({ month: "short" });
const monthAndYearLabel = eastern({ month: "short", year: "numeric" });
const yearLabel = eastern({ year: "numeric" });

const SESSION_MARKS: [hour: number, minute: number, label: string][] = [
  [4, 0, "4 AM"],
  [9, 30, "9:30 AM"],
  [16, 0, "4 PM"],
  [20, 0, "8 PM"],
];

function isMonday(time: number): boolean {
  const { year, month, day } = easternParts(time);
  return new Date(Date.UTC(year, month - 1, day)).getUTCDay() === 1;
}

/** Calendar boundaries after the Timeline's start, with the label each would carry. */
function calendarMarks(period: Period, timeline: Timeline): Mark[] {
  const { year, month, day } = easternParts(timeline.start);
  if (period === "1D") {
    return SESSION_MARKS.map(([hour, minute, label]) => ({
      time: easternToEpoch(year, month, day, hour, minute),
      label,
    }));
  }
  const marks: Mark[] = [];
  for (let step = 1; ; step++) {
    let time: number;
    if (period === "1W" || period === "1M") time = easternToEpoch(year, month, day + step, 0, 0);
    else if (period === "5Y" || period === "ALL") time = easternToEpoch(year + step, 1, 1, 0, 0);
    else time = easternToEpoch(year, month + step, 1, 0, 0);
    if (time > timeline.end) return marks;

    if (period === "1W") marks.push({ time, label: dayLabel.format(time) });
    else if (period === "1M") {
      if (isMonday(time)) marks.push({ time, label: dayLabel.format(time) });
    } else if (period === "5Y" || period === "ALL") marks.push({ time, label: yearLabel.format(time) });
    else marks.push({ time, label: monthLabel.format(time) });
  }
}

function originLabel(period: Period, start: number): string {
  if (period === "1D") return "12 AM";
  if (period === "1W" || period === "1M") return dayLabel.format(start);
  return monthAndYearLabel.format(start);
}

export function axisTicks(period: Period, timeline: Timeline): AxisTick[] {
  const ticks: AxisTick[] = [{ position: 0, label: originLabel(period, timeline.start) }];
  for (const mark of calendarMarks(period, timeline)) {
    const at = position(timeline, mark.time);
    const previous = ticks.at(-1);
    if (!previous || at > LAST_LABELLED_POSITION) continue;
    const distance = at - previous.position;
    if (distance >= MIN_SPACING) ticks.push({ position: at, label: mark.label });
    else if (distance < SAME_PLACE && ticks.length > 1) previous.label = mark.label;
  }
  return ticks;
}
