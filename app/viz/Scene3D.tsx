import { useEffect, useRef, useState, type ReactNode } from "react";
import type * as Three from "three";

/** Site colours resolved for the current theme, as three.js colours. */
export type Palette = { text: Three.Color; muted: Three.Color; rule: Three.Color; link: Three.Color };

export type DrawContext = {
  THREE: typeof Three;
  /** Everything drawn goes here; it is cleared and drawn again when the theme changes. */
  group: Three.Group;
  palette: Palette;
  /** An HTML label at a point, so text uses the site's fonts and colours. */
  label: (text: string, at: [number, number, number], className?: string) => void;
  /** An HTML label from markup made beforehand, such as TeX typeset with KaTeX while rendering. */
  markup: (html: string, at: [number, number, number], className?: string) => void;
};

export type Scene3DProps = {
  /** Describes the figure for screen readers and when WebGL is missing. */
  label: string;
  height?: number;
  /**
   * Where the camera looks from. With `extent`, the view is orthographic and shows
   * at least that half-size in scene units in both directions, which keeps lines parallel as in a drawn figure;
   * otherwise it is a perspective view with field of view `fov`. `width`, if given, is the half-width
   * that must fit across, for scenes much wider than tall.
   */
  camera: { position: [number, number, number]; target?: [number, number, number]; fov?: number; extent?: number; width?: number };
  draw: (context: DrawContext) => void;
  /** Shown instead of the canvas when WebGL is unavailable. */
  fallback?: ReactNode;
  caption?: ReactNode;
};

/**
 * A three.js canvas for notes. The first render is a plain frame, so pages
 * prerender without browser APIs; three.js loads on the client. It renders
 * only when the view changes, follows the theme, and can be turned by dragging.
 */
export function Scene3D({ label, height = 320, camera, draw, fallback, caption }: Scene3DProps) {
  const host = useRef<HTMLDivElement>(null);
  const drawRef = useRef(draw);
  drawRef.current = draw;
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const element = host.current;
    if (!element) return;
    let disposed = false;
    let cleanup = () => {};

    (async () => {
      const [THREE, { OrbitControls }, { CSS2DRenderer, CSS2DObject }] = await Promise.all([
        import("three"),
        import("three/addons/controls/OrbitControls.js"),
        import("three/addons/renderers/CSS2DRenderer.js"),
      ]);
      if (disposed) return;

      let renderer: Three.WebGLRenderer;
      try {
        renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
      } catch {
        setFailed(true);
        return;
      }
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      renderer.domElement.className = "viz-canvas";
      element.append(renderer.domElement);

      const labels = new CSS2DRenderer();
      labels.domElement.className = "viz-labels";
      element.append(labels.domElement);

      const scene = new THREE.Scene();
      const extent = camera.extent;
      const view = extent === undefined
        ? new THREE.PerspectiveCamera(camera.fov ?? 35, 1, 0.1, 1000)
        : new THREE.OrthographicCamera(-extent, extent, extent, -extent, 0.1, 1000);
      view.position.set(...camera.position);
      const target = new THREE.Vector3(...(camera.target ?? [0, 0, 0]));

      const controls = new OrbitControls(view, labels.domElement);
      controls.target.copy(target);
      controls.enableZoom = false;
      controls.enablePan = false;
      controls.update();

      const group = new THREE.Group();
      scene.add(group);

      const render = () => {
        renderer.render(scene, view);
        labels.render(scene, view);
      };

      const resolve = (variable: string) => {
        const probe = document.createElement("span");
        probe.style.color = `var(${variable})`;
        element.append(probe);
        const color = new THREE.Color(getComputedStyle(probe).color);
        probe.remove();
        return color;
      };

      const clear = () => {
        group.traverse((object) => {
          if (object instanceof CSS2DObject) object.element.remove();
          if (object instanceof THREE.Mesh || object instanceof THREE.LineSegments) {
            object.geometry.dispose();
            const materials = Array.isArray(object.material) ? object.material : [object.material];
            materials.forEach((material: Three.Material) => material.dispose());
          }
        });
        group.clear();
      };

      const redraw = () => {
        clear();
        const palette = { text: resolve("--text"), muted: resolve("--muted"), rule: resolve("--rule"), link: resolve("--link") };
        const place = (at: [number, number, number], className: string | undefined, fill: (node: HTMLSpanElement) => void) => {
          const node = document.createElement("span");
          node.className = className ? `viz-label ${className}` : "viz-label";
          fill(node);
          const object = new CSS2DObject(node);
          object.position.set(...at);
          group.add(object);
        };
        drawRef.current({
          THREE,
          group,
          palette,
          label: (text, at, className) => place(at, className, (node) => { node.textContent = text; }),
          markup: (html, at, className) => place(at, className, (node) => { node.innerHTML = html; }),
        });
        render();
      };

      const resize = () => {
        const width = element.clientWidth;
        renderer.setSize(width, height);
        labels.setSize(width, height);
        if (view instanceof THREE.PerspectiveCamera) view.aspect = width / height;
        else {
          const half = Math.max(extent! * Math.max(1, height / width), (camera.width ?? 0) * height / width);
          view.top = half;
          view.bottom = -half;
          view.left = -half * width / height;
          view.right = half * width / height;
        }
        view.updateProjectionMatrix();
        render();
      };

      controls.addEventListener("change", render);
      const observer = new ResizeObserver(resize);
      observer.observe(element);
      const themeWatch = new MutationObserver(redraw);
      themeWatch.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
      const scheme = matchMedia("(prefers-color-scheme: dark)");
      scheme.addEventListener("change", redraw);

      redraw();
      resize();

      cleanup = () => {
        scheme.removeEventListener("change", redraw);
        themeWatch.disconnect();
        observer.disconnect();
        controls.dispose();
        clear();
        renderer.dispose();
        renderer.domElement.remove();
        labels.domElement.remove();
      };
    })().catch(() => setFailed(true));

    return () => {
      disposed = true;
      cleanup();
    };
  }, [height, camera.position.join(), camera.target?.join(), camera.fov, camera.extent, camera.width]);

  return <figure className="viz">
    {failed
      ? <div className="viz-fallback">{fallback ?? label}</div>
      : <div ref={host} className="viz-stage" style={{ height }} role="img" aria-label={label} />}
    {caption && <figcaption className="viz-caption">{caption}</figcaption>}
  </figure>;
}
