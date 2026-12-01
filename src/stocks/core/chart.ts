// ABOUTME: Turns a Symbol's prices into the line geometry drawn on its Card.
// ABOUTME: Horizontal position comes from the shared Timeline; vertical position from the Card's own price range.
import { isExtendedHours } from "./easternTime";
import { position, type Timeline } from "./timeline";

/** Timeline position from 0 to 1, price, and epoch milliseconds. */
export type HoverPoint = [position: number, price: number, time: number];

export interface Run {
  path: string;
  extended: boolean;
}

export interface ChartGeometry {
  runs: Run[];
  baselineY: number;
  /** Null when the Card has no Reference Price. */
  referenceY: number | null;
  hoverPoints: HoverPoint[];
}

export interface ChartInput {
  points: { time: number; price: number }[];
  timeline: Timeline;
  baseline: number;
  referencePrice?: number;
  dimExtendedHours: boolean;
  /** Draw a gap between prices longer than this many milliseconds as a flat line followed by a step. */
  holdThroughSilencesLongerThan?: number;
  /** Price to draw from the start of the Timeline until the first price, when the first price comes later. */
  leadInPrice?: number;
  width: number;
  height: number;
  padding: number;
}

const HOVER_REACH = 0.02;

function round(value: number, places: number): number {
  return Number(value.toFixed(places));
}

export function chartGeometry(input: ChartInput): ChartGeometry {
  const { timeline, baseline, width, height, padding } = input;
  const visible = input.points
    .map((point) => ({ ...point, at: position(timeline, point.time) }))
    .filter((point) => point.at >= 0 && point.at <= 1);

  const first = visible[0];
  const drawn =
    input.leadInPrice !== undefined && first && first.at > 0
      ? [{ time: timeline.start, price: input.leadInPrice, at: 0 }, ...visible]
      : visible;

  const prices = [baseline, ...drawn.map((point) => point.price)];
  if (input.referencePrice !== undefined) prices.push(input.referencePrice);
  const low = Math.min(...prices);
  const high = Math.max(...prices);
  const y = (price: number) =>
    round(high === low ? height / 2 : padding + ((high - price) / (high - low)) * (height - 2 * padding), 1);
  const x = (point: { at: number }) => round(point.at * width, 1);
  const coordinate = (point: { at: number; price: number }) => `${x(point)},${y(point.price)}`;
  const holdLongerThan = input.holdThroughSilencesLongerThan ?? Number.POSITIVE_INFINITY;

  const runs: Run[] = [];
  let previous: (typeof drawn)[number] | undefined;
  for (const point of drawn) {
    const extended = input.dimExtendedHours && isExtendedHours(point.time);
    const current = runs.at(-1);
    if (!previous) {
      runs.push({ path: `M${coordinate(point)}`, extended });
    } else {
      const held = point.time - previous.time > holdLongerThan ? ` L${x(point)},${y(previous.price)}` : "";
      const lineTo = `${held} L${coordinate(point)}`;
      if (current && current.extended === extended) current.path += lineTo;
      else runs.push({ path: `M${coordinate(previous)}${lineTo}`, extended });
    }
    previous = point;
  }

  return {
    runs,
    baselineY: y(baseline),
    referenceY: input.referencePrice === undefined ? null : y(input.referencePrice),
    hoverPoints: visible.map((point) => [round(point.at, 4), point.price, point.time]),
  };
}

/** Returns null when the pointer is over a part of the Timeline where this chart has no prices. */
export function nearestPoint(points: HoverPoint[], at: number): HoverPoint | null {
  const first = points[0];
  const last = points.at(-1);
  if (!first || !last || at < first[0] - HOVER_REACH || at > last[0] + HOVER_REACH) return null;
  return points.reduce((nearest, point) => (Math.abs(point[0] - at) < Math.abs(nearest[0] - at) ? point : nearest));
}
