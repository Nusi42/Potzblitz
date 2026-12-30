// The 3D view: the parts side by side, turned, moved and brought closer with the kit's gestures.
import type { Part } from "../engine/build.ts";
import { rgbOf } from "../kit/print/colour.ts";
import { normalOf } from "../kit/print/stl.ts";
import { gestures, usualDrag } from "../kit/view/gestures.ts";
import { program, survivesLoss } from "../kit/view/program.ts";

const VERTEX = `#version 300 es
in vec3 at;
in vec3 up;
in vec3 tint;
uniform vec4 look; // turn, tilt, scale, width of the view by its height
uniform vec2 pan;
uniform float high;
out float light;
out vec3 paint;
vec3 turned(vec3 p) {
  float c = cos(look.x), s = sin(look.x), d = cos(look.y), t = sin(look.y);
  p = vec3(p.x * c - p.y * s, p.x * s + p.y * c, p.z);
  return vec3(p.x, p.y * t + p.z * d, p.z * t - p.y * d);
}
void main() {
  vec3 p = turned(at - vec3(0, 0, high / 2.0)) * look.z;
  paint = tint;
  light = 0.35 + 0.65 * max(0.0, dot(turned(up), normalize(vec3(-0.4, 0.6, 0.8))));
  gl_Position = vec4((p.x + pan.x) / look.w, p.y + pan.y, -p.z * 0.2, 1);
}`;
const FRAGMENT = `#version 300 es
precision highp float;
in float light;
in vec3 paint;
uniform vec3 colour;
out vec4 shown;
void main() { shown = vec4((paint.r < 0.0 ? colour : paint) * light, 1); }`;

/** For each corner: a place, a direction and a colour. */
const FLOATS = 9;
/** Of a part that has a colour of its own, but no particular one. */
const OWN = "#f4efe6";

const clamp = (v: number, low: number, high: number) => Math.min(high, Math.max(low, v));

export class Viewer {
  private readonly gl: WebGL2RenderingContext;
  private readonly canvas: HTMLCanvasElement;
  private made: WebGLProgram;
  /** Corner by corner: a place, the way its face looks, and a colour, below 0 for the pot's. */
  private corners = new Float32Array();
  private buffer: WebGLBuffer | null = null;
  private size: readonly [number, number, number] = [1, 1, 1];
  private turn = 0;
  private tilt = 0.35;
  private zoom = 1;
  private pan = { x: 0, y: 0 };

  constructor(canvas: HTMLCanvasElement) {
    const gl = canvas.getContext("webgl2", { antialias: true });
    if (!gl)
      throw new Error(
        "This browser cannot show 3D (WebGL 2 is missing). Saving files still works.",
      );
    this.gl = gl;
    this.canvas = canvas;
    const make = () => program(gl, VERTEX, FRAGMENT, ["at", "up", "tint"]);
    this.made = make();
    survivesLoss(canvas, () => {
      this.made = make();
      this.fill();
      this.draw();
    });
    new ResizeObserver(() => {
      this.draw();
    }).observe(canvas);
    const move = (dx: number, dy: number) => {
      this.pan.x += (2 * dx) / canvas.clientHeight;
      this.pan.y -= (2 * dy) / canvas.clientHeight;
      this.draw();
    };
    gestures(canvas, {
      turn: (dx, dy) => {
        this.turn += dx * 0.008;
        this.tilt = clamp(this.tilt + dy * 0.008, -Math.PI / 2, Math.PI / 2);
        this.draw();
      },
      move,
      closer: (times, at) => {
        const zoom = clamp(this.zoom * times, 0.2, 20);
        const { left, top, width, height } = canvas.getBoundingClientRect();
        const by = zoom / this.zoom;
        const x = at ? (2 * (at.x - left) - width) / height : 0;
        const y = at ? 1 - (2 * (at.y - top)) / height : 0;
        this.pan = { x: x + (this.pan.x - x) * by, y: y + (this.pan.y - y) * by };
        this.zoom = zoom;
        this.draw();
      },
      take: () => undefined,
      drag: usualDrag,
      click: () => undefined,
      hover: () => undefined,
      twice: () => {
        Object.assign(this, { turn: 0, tilt: 0.35, zoom: 1, pan: { x: 0, y: 0 } });
        this.draw();
      },
    });
  }

  /** Lays the parts in a row, the pot in the middle of the view if it is alone. */
  show(parts: readonly Part[]): void {
    const gap = 12;
    const wide = parts.reduce((sum, p) => sum + (p.inPot ? 0 : p.size[0] + gap), -gap);
    const all = new Float32Array(parts.reduce((n, p) => n + p.triangles.length * FLOATS, 0));
    let [at, left, shift] = [0, -wide / 2, 0];
    for (const part of parts) {
      if (!part.inPot) {
        shift = left + part.size[0] / 2;
        left += part.size[0] + gap;
      }
      const tint = part.inPot ? rgbOf(part.colour ?? OWN).map((v) => v / 255) : [-1, -1, -1];
      for (let i = 0; i < part.triangles.length; i += 3) {
        const normal = normalOf(part, i);
        for (let k = 0; k < 3; k++) {
          const p = 3 * (part.triangles[i + k] ?? 0);
          all[at++] = (part.positions[p] ?? 0) + shift;
          all[at++] = part.positions[p + 1] ?? 0;
          all[at++] = part.positions[p + 2] ?? 0;
          for (const n of normal) all[at++] = n;
          for (const c of tint) all[at++] = c;
        }
      }
    }
    this.size = [
      wide,
      Math.max(...parts.map((p) => p.size[1])),
      Math.max(...parts.map((p) => p.size[2])),
    ];
    this.corners = all;
    this.fill();
    this.draw();
  }

  private fill(): void {
    const { gl } = this;
    gl.deleteBuffer(this.buffer);
    this.buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer);
    gl.bufferData(gl.ARRAY_BUFFER, this.corners, gl.STATIC_DRAW);
  }

  draw(): void {
    const { gl, canvas, made, size, corners, buffer } = this;
    if (corners.length === 0 || gl.isContextLost()) return;
    canvas.width = Math.round(canvas.clientWidth * devicePixelRatio);
    canvas.height = Math.round(canvas.clientHeight * devicePixelRatio);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);
    gl.useProgram(made);
    const at = (name: string) => gl.getUniformLocation(made, name);
    const [wide, deep, high] = size;
    const aspect = canvas.width / canvas.height;
    const fits = Math.min(1.7 / Math.hypot(deep, high), (1.8 * aspect) / Math.hypot(wide, deep));
    const scale = fits * this.zoom;
    gl.uniform4f(at("look"), this.turn, this.tilt, scale, aspect);
    gl.uniform2f(at("pan"), this.pan.x, this.pan.y);
    gl.uniform1f(at("high"), high);
    const colour = getComputedStyle(canvas).getPropertyValue("--part").trim();
    gl.uniform3fv(
      at("colour"),
      rgbOf(colour).map((v) => v / 255),
    );
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    for (const i of [0, 1, 2]) {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, 3, gl.FLOAT, false, 4 * FLOATS, i * 12);
    }
    gl.drawArrays(gl.TRIANGLES, 0, corners.length / FLOATS);
  }
}
