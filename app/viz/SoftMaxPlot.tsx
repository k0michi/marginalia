import { useId, useState } from "react";
import { softMax, softMaxCurve, type Point } from "./softmax";
import { Tex } from "./Tex";

type Props = {
  /** Largest w on the slider. */
  maxW?: number;
  /** w shown first. */
  initialW?: number;
};

const xFrom = -3;
const xTo = 3;
const width = 480;
const height = 300;
const pad = { left: 36, right: 12, top: 12, bottom: 28 };

/** A tick label as TeX would set it: a true minus sign, not a hyphen. */
const tick = (value: number) => (value < 0 ? `\u2212${-value}` : `${value}`);

/**
 * The graph of x ↦ soft_w(x, 0) with a slider for w, against max(x, 0) and
 * max(x, 0) + w log 2. Plain SVG, so the prerender draws it at the first w.
 */
export function SoftMaxPlot({ maxW = 2, initialW = 0.5 }: Props) {
  if (!(maxW > 0) || !Number.isFinite(maxW)) throw new Error(`SoftMaxPlot: maxW must be a positive number, got ${maxW}`);
  if (!(initialW >= 0 && initialW <= maxW)) throw new Error(`SoftMaxPlot: initialW must be between 0 and ${maxW}, got ${initialW}`);
  const [w, setW] = useState(initialW);
  const sliderId = useId();

  const yFrom = -0.5;
  const yTo = xTo + maxW * Math.log(2) + 0.25;
  const sx = (x: number) => pad.left + ((x - xFrom) / (xTo - xFrom)) * (width - pad.left - pad.right);
  const sy = (y: number) => height - pad.bottom - ((y - yFrom) / (yTo - yFrom)) * (height - pad.top - pad.bottom);
  const path = (points: Point[]) => points.map(([x, y], n) => `${n === 0 ? "M" : "L"}${sx(x).toFixed(1)},${sy(y).toFixed(1)}`).join("");

  const lift = w * Math.log(2);
  const maxLine = path([[xFrom, 0], [0, 0], [xTo, xTo]]);
  const upperLine = path([[xFrom, lift], [0, lift], [xTo, xTo + lift]]);
  const curve = path(softMaxCurve(0, w, xFrom, xTo, 120));
  const ticksX = [-3, -2, -1, 0, 1, 2, 3];
  const ticksY = Array.from({ length: Math.floor(yTo) + 1 }, (_, n) => n);

  return (
    <figure className="viz plot">
      <svg className="plot-svg" viewBox={`0 0 ${width} ${height}`} role="img" aria-label={`soft max のグラフ（w = ${w.toFixed(2)}）`}>
        {ticksY.map((y) => (
          <g key={`y${y}`}>
            <line className="plot-grid" x1={pad.left} x2={width - pad.right} y1={sy(y)} y2={sy(y)} />
            <text className="plot-tick" x={pad.left - 6} y={sy(y)} textAnchor="end" dominantBaseline="middle">{tick(y)}</text>
          </g>
        ))}
        {ticksX.map((x) => (
          <g key={`x${x}`}>
            <line className="plot-grid" x1={sx(x)} x2={sx(x)} y1={pad.top} y2={height - pad.bottom} />
            <text className="plot-tick" x={sx(x)} y={height - pad.bottom + 16} textAnchor="middle">{tick(x)}</text>
          </g>
        ))}
        <path className="plot-max" d={maxLine} />
        <path className="plot-bound" d={upperLine} />
        <path className="plot-curve" d={curve} />
        <circle className="plot-point" cx={sx(0)} cy={sy(softMax([0, 0], w))} r={3.5} />
      </svg>
      <div className="plot-controls">
        <label htmlFor={sliderId}><Tex>{`w=${w.toFixed(2)}`}</Tex></label>
        <input id={sliderId} type="range" min={0} max={maxW} step={0.01} value={w} onChange={(event) => setW(Number(event.currentTarget.value))} />
      </div>
      <figcaption className="viz-caption">
        <span className="plot-key plot-key-curve"><Tex>{String.raw`\operatorname{soft}_w(x,0)`}</Tex></span>
        <span className="plot-key plot-key-max"><Tex>{String.raw`\max(x,0)`}</Tex></span>
        <span className="plot-key plot-key-bound"><Tex>{String.raw`\max(x,0)+w\log2`}</Tex></span>
        <span><Tex>x=0</Tex> での値 <Tex>{String.raw`w\log2=` + lift.toFixed(3)}</Tex></span>
      </figcaption>
    </figure>
  );
}
