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
  hoverPoints: HoverPoint[];
}

export interface ChartInput {
  points: { time: number; price: number }[];
  timeline: Timeline;
  baseline: number;
  dimExtendedHours: boolean;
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

  const prices = [baseline, ...visible.map((point) => point.price)];
  const low = Math.min(...prices);
  const high = Math.max(...prices);
  const y = (price: number) =>
    round(high === low ? height / 2 : padding + ((high - price) / (high - low)) * (height - 2 * padding), 1);
  const coordinate = (point: { at: number; price: number }) => `${round(point.at * width, 1)},${y(point.price)}`;

  const runs: Run[] = [];
  let previous: (typeof visible)[number] | undefined;
  for (const point of visible) {
    const extended = input.dimExtendedHours && isExtendedHours(point.time);
    const current = runs.at(-1);
    if (current && current.extended === extended) {
      current.path += ` L${coordinate(point)}`;
    } else if (previous) {
      runs.push({ path: `M${coordinate(previous)} L${coordinate(point)}`, extended });
    } else {
      runs.push({ path: `M${coordinate(point)}`, extended });
    }
    previous = point;
  }

  return {
    runs,
    baselineY: y(baseline),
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
