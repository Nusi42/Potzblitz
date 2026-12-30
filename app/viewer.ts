// The 3D view: one solid, turned, moved and brought closer with the kit's gestures.
import type { Solid } from "../engine/build.ts";
import { rgbOf } from "../kit/print/colour.ts";
import { gestures, usualDrag } from "../kit/view/gestures.ts";
import { program, survivesLoss } from "../kit/view/program.ts";

const VERTEX = `#version 300 es
in vec3 at;
in vec3 up;
uniform vec4 look; // turn, tilt, scale, width of the view by its height
uniform vec2 pan;
uniform float high;
out float light;
vec3 turned(vec3 p) {
  float c = cos(look.x), s = sin(look.x), d = cos(look.y), t = sin(look.y);
  p = vec3(p.x * c - p.y * s, p.x * s + p.y * c, p.z);
  return vec3(p.x, p.y * t + p.z * d, p.z * t - p.y * d);
}
void main() {
  vec3 p = turned(at - vec3(0, 0, high / 2.0)) * look.z;
  light = 0.35 + 0.65 * max(0.0, dot(turned(up), normalize(vec3(-0.4, 0.6, 0.8))));
  gl_Position = vec4((p.x + pan.x) / look.w, p.y + pan.y, -p.z * 0.1, 1);
}`;
const FRAGMENT = `#version 300 es
precision highp float;
in float light;
uniform vec3 colour;
out vec4 shown;
void main() { shown = vec4(colour * light, 1); }`;

const clamp = (v: number, low: number, high: number) => Math.min(high, Math.max(low, v));

export class Viewer {
  private readonly gl: WebGL2RenderingContext;
  private readonly canvas: HTMLCanvasElement;
  private made: WebGLProgram;
  private solid: Solid | undefined;
  private turn = 0.5;
  private tilt = 0.6;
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
    const make = () => program(gl, VERTEX, FRAGMENT, ["at", "up"]);
    this.made = make();
    survivesLoss(canvas, () => {
      this.made = make();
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
        Object.assign(this, { turn: 0.5, tilt: 0.6, zoom: 1, pan: { x: 0, y: 0 } });
        this.draw();
      },
    });
  }

  show(solid: Solid): void {
    this.solid = solid;
    this.draw();
  }

  draw(): void {
    const { gl, canvas, made, solid } = this;
    if (!solid || gl.isContextLost()) return;
    canvas.width = Math.round(canvas.clientWidth * devicePixelRatio);
    canvas.height = Math.round(canvas.clientHeight * devicePixelRatio);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);
    gl.useProgram(made);
    const at = (name: string) => gl.getUniformLocation(made, name);
    const [wide, deep, high] = solid.size;
    const scale = (1.5 * this.zoom) / Math.hypot(wide, deep, high);
    gl.uniform4f(at("look"), this.turn, this.tilt, scale, canvas.width / canvas.height);
    gl.uniform2f(at("pan"), this.pan.x, this.pan.y);
    gl.uniform1f(at("high"), high);
    const colour = getComputedStyle(canvas).getPropertyValue("--part").trim();
    gl.uniform3fv(
      at("colour"),
      rgbOf(colour).map((v) => v / 255),
    );
    // Each corner of each triangle, with the way its face looks.
    const all = new Float32Array(solid.triangles.length * 6);
    for (let i = 0; i < solid.triangles.length; i += 3) {
      const [a, b, c] = [0, 1, 2].map((k) => {
        const p = 3 * (solid.triangles[i + k] ?? 0);
        return solid.positions.subarray(p, p + 3);
      });
      if (!a || !b || !c) continue;
      const side = (p: Float32Array, k: number) => (p[k] ?? 0) - (a[k] ?? 0);
      const cross = [0, 1, 2].map((k) => {
        const [m, n] = [(k + 1) % 3, (k + 2) % 3];
        return side(b, m) * side(c, n) - side(b, n) * side(c, m);
      });
      const long = Math.hypot(...cross) || 1;
      [a, b, c].forEach((p, k) => {
        all.set([...p, ...cross.map((v) => v / long)], (i + k) * 6);
      });
    }
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, all, gl.STREAM_DRAW);
    for (const i of [0, 1]) {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, 3, gl.FLOAT, false, 24, i * 12);
    }
    gl.drawArrays(gl.TRIANGLES, 0, solid.triangles.length);
    gl.deleteBuffer(buffer);
  }
}
