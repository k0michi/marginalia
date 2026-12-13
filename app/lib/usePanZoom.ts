import { useCallback, useEffect, useRef, useState } from "react";
import { fitView, panView, resizeView, scaleOf, toContent, zoomView, type Bounds, type Size, type View } from "./viewport";

/** The first view is never smaller than this, so labels stay readable; zooming out goes further. */
const readableScale = 0.8;
const maxScale = 3;
/** A press that moves less than this many pixels is a click, not a drag. */
const dragThreshold = 4;

type Pointer = { x: number; y: number };

/**
 * Zooming and panning of an SVG by changing its viewBox: the wheel or a pinch
 * zooms, dragging pans. Before the element is measured (and while
 * prerendering) the viewBox is the whole content. With `wheel` false, the
 * wheel zooms only with Ctrl or ⌘ held, which is also how trackpads report a
 * pinch, so the page keeps scrolling past the figure. The first view shows
 * the whole content if it is readable that way, and otherwise starts at
 * `start`, a corner in content coordinates.
 */
export function usePanZoom(content: Bounds, wheel: boolean, start?: { x?: number; y?: number }) {
  const ref = useRef<SVGSVGElement>(null);
  const [state, setState] = useState<{ view: View; size: Size } | null>(null);
  const current = useRef(state);
  current.current = state;
  const contentRef = useRef(content);
  contentRef.current = content;
  const startRef = useRef(start);
  startRef.current = start;

  const limits = (size: Size) => {
    const { width, height } = contentRef.current;
    const whole = Math.min(size.width / width, size.height / height);
    return { min: Math.min(whole, readableScale) * 0.8, max: maxScale };
  };
  const initial = (size: Size) => fitView(contentRef.current, size, { min: readableScale, max: 1 }, startRef.current);

  const update = useCallback((change: (view: View, size: Size) => View) => {
    const now = current.current;
    if (!now) return;
    const next = { view: change(now.view, now.size), size: now.size };
    current.current = next;
    setState(next);
  }, []);

  const key = `${content.x} ${content.y} ${content.width} ${content.height}`;
  useEffect(() => {
    const svg = ref.current;
    if (!svg) return;
    const measure = () => {
      const size = { width: svg.clientWidth, height: svg.clientHeight };
      if (size.width === 0 || size.height === 0) return;
      const before = current.current;
      const view = before && before.size.width ? resizeView(before.view, before.size, size) : initial(size);
      current.current = { view, size };
      setState(current.current);
    };
    current.current = null;
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(svg);
    return () => observer.disconnect();
  }, [key]);

  useEffect(() => {
    const svg = ref.current;
    if (!svg) return;
    const local = (event: { clientX: number; clientY: number }): Pointer => {
      const box = svg.getBoundingClientRect();
      return { x: event.clientX - box.left, y: event.clientY - box.top };
    };

    const onWheel = (event: WheelEvent) => {
      if (!wheel && !event.ctrlKey && !event.metaKey) return;
      event.preventDefault();
      const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? 400 : 1;
      const factor = Math.exp(-event.deltaY * unit * (event.ctrlKey ? 0.01 : 0.002));
      const point = local(event);
      update((view, size) => zoomView(view, factor, toContent(view, size, point), size, limits(size)));
    };

    const pointers = new Map<number, Pointer>();
    let start: Pointer | null = null;
    let dragged = false;
    const onDown = (event: PointerEvent) => {
      if (event.pointerType === "mouse" && event.button !== 0) return;
      pointers.set(event.pointerId, local(event));
      if (pointers.size === 1) {
        start = local(event);
        dragged = false;
      }
    };
    const onMove = (event: PointerEvent) => {
      const before = pointers.get(event.pointerId);
      if (!before) return;
      const after = local(event);
      if (!dragged && start && Math.hypot(after.x - start.x, after.y - start.y) < dragThreshold && pointers.size === 1) return;
      if (!dragged) {
        dragged = true;
        for (const id of pointers.keys()) if (!svg.hasPointerCapture(id)) svg.setPointerCapture(id);
      }
      if (pointers.size === 1) {
        update((view, size) => panView(view, after.x - before.x, after.y - before.y, size));
      } else if (pointers.size === 2) {
        const [other] = [...pointers].filter(([id]) => id !== event.pointerId).map(([, point]) => point);
        const distance = (a: Pointer, b: Pointer) => Math.hypot(a.x - b.x, a.y - b.y) || 1;
        const middle = (a: Pointer, b: Pointer) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
        const from = middle(before, other);
        const to = middle(after, other);
        update((view, size) => {
          const zoomed = zoomView(view, distance(after, other) / distance(before, other), toContent(view, size, from), size, limits(size));
          return panView(zoomed, to.x - from.x, to.y - from.y, size);
        });
      }
      pointers.set(event.pointerId, after);
    };
    const onUp = (event: PointerEvent) => {
      pointers.delete(event.pointerId);
      if (pointers.size === 1) start = [...pointers.values()][0];
    };
    // A drag that ends on a node must not follow its link.
    const onClick = (event: MouseEvent) => {
      if (!dragged) return;
      event.preventDefault();
      event.stopPropagation();
      dragged = false;
    };

    svg.addEventListener("wheel", onWheel, { passive: false });
    svg.addEventListener("pointerdown", onDown);
    svg.addEventListener("pointermove", onMove);
    svg.addEventListener("pointerup", onUp);
    svg.addEventListener("pointercancel", onUp);
    svg.addEventListener("click", onClick, true);
    return () => {
      svg.removeEventListener("wheel", onWheel);
      svg.removeEventListener("pointerdown", onDown);
      svg.removeEventListener("pointermove", onMove);
      svg.removeEventListener("pointerup", onUp);
      svg.removeEventListener("pointercancel", onUp);
      svg.removeEventListener("click", onClick, true);
    };
  }, [wheel, update]);

  const zoomBy = (factor: number) => update((view, size) =>
    zoomView(view, factor, { x: view.x + view.width / 2, y: view.y + view.height / 2 }, size, limits(size)));

  return {
    ref,
    view: state?.view ?? content,
    scale: state ? scaleOf(state.view, state.size) : undefined,
    zoomIn: () => zoomBy(1.4),
    zoomOut: () => zoomBy(1 / 1.4),
    showAll: () => update((_, size) => fitView(contentRef.current, size, limits(size))),
    reset: () => update((_, size) => initial(size)),
  };
}
