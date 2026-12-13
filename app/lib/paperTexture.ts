/**
 * A tile of paper grain drawn once with a WebGL fragment shader: a speckle
 * per pixel, like film grain, over a faint lit tooth and soft mottling. The
 * tile wraps, so it repeats without seams. It is a grey shade around white,
 * meant to be multiplied into a light page (or inverted and screened onto a
 * dark one).
 */

const vertex = `
attribute vec2 position;
void main() { gl_Position = vec4(position, 0.0, 1.0); }
`;

const fragment = `
precision highp float;
uniform float size;     // tile size in pixels
uniform float grain;    // per-pixel speckle
uniform float strength; // lit tooth and mottling

// Everything is periodic over the tile so it repeats without seams.
float hash(vec2 p) {
  p = fract(p * vec2(0.1031, 0.1030));
  p += dot(p, p.yx + 33.33);
  return fract((p.x + p.y) * p.x);
}

float noise(vec2 p, float period) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  float a = hash(mod(i, period));
  float b = hash(mod(i + vec2(1.0, 0.0), period));
  float c = hash(mod(i + vec2(0.0, 1.0), period));
  float d = hash(mod(i + vec2(1.0, 1.0), period));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}

float fbm(vec2 uv, float period) {
  float sum = 0.0;
  float amplitude = 0.5;
  for (int octave = 0; octave < 5; octave++) {
    sum += amplitude * noise(uv * period, period);
    period *= 2.0;
    amplitude *= 0.5;
  }
  return sum;
}

float height(vec2 uv) { return fbm(uv, 128.0); }

void main() {
  vec2 uv = gl_FragCoord.xy / size;
  float e = 1.0 / size;
  float dx = height(uv + vec2(e, 0.0)) - height(uv - vec2(e, 0.0));
  float dy = height(uv + vec2(0.0, e)) - height(uv - vec2(0.0, e));
  vec3 normal = normalize(vec3(-dx * 6.0, -dy * 6.0, 1.0));
  vec3 light = normalize(vec3(-0.6, 0.6, 0.55));
  float lit = dot(normal, light) - light.z;
  float mottling = fbm(uv + 0.37, 4.0) - 0.5;
  float speckle = hash(gl_FragCoord.xy + 0.5) - 0.5;
  float shade = 1.0 + strength * (lit + mottling * 0.35) + grain * speckle;
  gl_FragColor = vec4(vec3(clamp(shade, 0.0, 1.0)), 1.0);
}
`;

export type PaperOptions = { size?: number; grain?: number; strength?: number };

/** Draws a tile and returns it as an object URL, or undefined without WebGL. */
export async function paperTexture({ size = 384, grain = 0.12, strength = 0.05 }: PaperOptions = {}) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const gl = canvas.getContext("webgl", { preserveDrawingBuffer: true });
  if (!gl) return undefined;
  const compile = (type: number, source: string) => {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader) ?? "shader");
    return shader;
  };
  const program = gl.createProgram()!;
  gl.attachShader(program, compile(gl.VERTEX_SHADER, vertex));
  gl.attachShader(program, compile(gl.FRAGMENT_SHADER, fragment));
  gl.linkProgram(program);
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const position = gl.getAttribLocation(program, "position");
  gl.enableVertexAttribArray(position);
  gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);
  gl.uniform1f(gl.getUniformLocation(program, "size"), size);
  gl.uniform1f(gl.getUniformLocation(program, "grain"), grain);
  gl.uniform1f(gl.getUniformLocation(program, "strength"), strength);
  gl.viewport(0, 0, size, size);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve));
  gl.getExtension("WEBGL_lose_context")?.loseContext();
  return blob ? URL.createObjectURL(blob) : undefined;
}

/** The tile's size on the page in CSS pixels. */
const tileSize = 384;
let applied: Promise<void> | undefined;

/**
 * Draws the tile once and sets it as --paper-texture on <html>. It is drawn
 * at the screen's pixel density so each speckle is one device pixel.
 */
export function applyPaperTexture() {
  applied ??= paperTexture({ size: Math.round(tileSize * devicePixelRatio) })
    .then((url) => {
      if (!url) return;
      const style = document.documentElement.style;
      style.setProperty("--paper-texture", `url(${url})`);
      style.setProperty("--paper-size", `${tileSize}px`);
    })
    .catch((error) => console.error("The paper texture could not be drawn", error));
  return applied;
}
