/**
 * The visible part of a zoomable SVG, as its viewBox in content coordinates.
 * The viewBox keeps the aspect ratio of the element showing it, so one
 * content unit is `size.width / view.width` screen pixels in both directions.
 */

export type View = { x: number; y: number; width: number; height: number };
export type Size = { width: number; height: number };
export type Bounds = { x: number; y: number; width: number; height: number };
export type ScaleLimits = { min: number; max: number };

export const scaleOf = (view: View, size: Size) => size.width / view.width;

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

/**
 * Shows the content at the largest scale within `limits` that fits it.
 * Content is centred along each axis on which it fits. Along one on which it
 * does not, the view starts at `start` (by default the content's left or top
 * edge) without running past the far edge.
 */
export function fitView(content: Bounds, size: Size, limits: ScaleLimits, start: { x?: number; y?: number } = {}): View {
  const scale = clamp(Math.min(size.width / content.width, size.height / content.height), limits.min, limits.max);
  const width = size.width / scale;
  const height = size.height / scale;
  const place = (from: number, length: number, visible: number, at = from) =>
    visible >= length ? from + (length - visible) / 2 : clamp(at, from, from + length - visible);
  const x = place(content.x, content.width, width, start.x);
  const y = place(content.y, content.height, height, start.y);
  return { x, y, width, height };
}

/** Zooms by `factor` (above 1 zooms in) about a point given in content coordinates, which stays where it is on screen. */
export function zoomView(view: View, factor: number, anchor: { x: number; y: number }, size: Size, limits: ScaleLimits): View {
  const scale = clamp(scaleOf(view, size) * factor, limits.min, limits.max);
  const width = size.width / scale;
  const height = size.height / scale;
  const ratio = width / view.width;
  return { x: anchor.x - (anchor.x - view.x) * ratio, y: anchor.y - (anchor.y - view.y) * ratio, width, height };
}

/** Moves the content by a distance in screen pixels. */
export function panView(view: View, dx: number, dy: number, size: Size): View {
  const scale = scaleOf(view, size);
  return { ...view, x: view.x - dx / scale, y: view.y - dy / scale };
}

/** Keeps the scale and the centre when the element changes size. */
export function resizeView(view: View, from: Size, to: Size): View {
  const scale = scaleOf(view, from);
  const width = to.width / scale;
  const height = to.height / scale;
  return { x: view.x + (view.width - width) / 2, y: view.y + (view.height - height) / 2, width, height };
}

/** Converts a point in pixels from the element's top-left corner into content coordinates. */
export function toContent(view: View, size: Size, point: { x: number; y: number }) {
  const scale = scaleOf(view, size);
  return { x: view.x + point.x / scale, y: view.y + point.y / scale };
}
