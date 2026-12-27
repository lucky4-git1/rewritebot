"use client";

import React, { useEffect, useRef, useState, type CSSProperties } from "react";
import { Link } from "react-router-dom";

// ── moved controls (builder) ──
/**
 * Controls moved in the builder: into Advanced, out of it, or into groups of
 * their own. The code reads each one where it was first written, so the props
 * are put back in that shape before anything reads them.
 */
const MOVED_CONTROLS: { into: Record<string, string>; out: Record<string, string> } = {
  into: {},
  out: { hover: "advanced" },
};
const GROUP_FALLBACKS: Record<string, any> = {};
function withMovedControls(props: any): any {
  const out = { ...props };
  for (const [k, g] of Object.entries(MOVED_CONTROLS.into)) {
    out[k] = props?.[g]?.[k] ?? GROUP_FALLBACKS[g]?.[k];
  }
  for (const [k, g] of Object.entries(MOVED_CONTROLS.out)) {
    if (out[k] !== undefined) out[g] = { ...(out[g] ?? {}), [k]: out[k] };
  }
  return out;
}
// ── /moved controls ──

// ── Reference frame ─────────────────────────────────────────────────────────
const REF_W = 1200;
const REF_H = 800;
const REF_ASPECT = REF_W / REF_H;
const PW = 832 / 1248;

const FLOW_COEF = new Float32Array([
  0.30816, 0.40006, -0.05315, 0.03825,
  0.46095, 0.74368, -0.95943, 0.25752,
  -2.32926, 7.13898, -5.7034, 3.24016,
  0.39316, 3.8443, 0.64143, -5.62281,
  0.57072, -10.80117, 19.14651, -10.95897,
  -0.16449, -15.01109, 8.49324, 12.85689,
  6.02743, -4.75034, 5.28248, -2.22032,
]);
const WAIST0 = 0.5;
const PINCH_SIGMA = 0.3;

const ENV_U = 65;
const ENV_Y = 97;
const ENV_U0 = -0.3;
const ENV_U1 = 1.3;
const ENV_MAX = 2.6;
const ENV_B64 =
  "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";

const FIB_W = 2048;
const FIB_H = 256;
const FIB_U0 = -0.15;
const FIB_U1 = 1.15;
const FIB_PERIOD = 2;
const FIBRES_PER_LANE = 2.4;
const BED_PER_LANE = 4;
const RANGE_Y0 = -0.75;
const RANGE_LEN = 2.5;
const DUST_PER_UNIT = 30000;
const GLINT_SEG = 10;
const TILT_PERSPECTIVE = 1.5;
const MAX_PIXELS = 2.6e6;
const QUALITY_LEVELS = [1, 0.85, 0.72, 0.6];
const FLOW_RATE = 1;
const SMOOTH_FLOW_PX = 45;

const HOVER_RUSH = 3;
const LIGHT_REACH = 0.025;
const LANE_REACH = 0.06;
const LIGHT_ON = 0.3;
const LIGHT_OFF = 0.2;
const CLOCK_RUSH = 0.35;
const HOVER_IN = 0.35;
const HOVER_OUT = 0.7;

const DEFAULTS = {
  background: "#131212",
  baseColor: "#FF6800",
  accentColor: "#FF0000",
  speed: 40,
  scale: 130,
  density: 200,
  pinch: 41,
  fringe: 100,
};

const DEFAULT_PLACEMENT = { x: 0, y: 0, angle: 0, tilt: 0 };
type Placement = typeof DEFAULT_PLACEMENT;

const DEFAULT_ADVANCED = {
  seed: 1,
  lanes: 46,
  occupancy: 55,
  waistY: 50,
  lean: 100,
  streakLength: 18,
  streakWidth: 1,
  defocus: 100,
  coreColor: "#EADBB9",
  violetColor: "#8A6CFF",
  midColor: "#8D6A61",
  hazeColor: "#6E4A40",
  dustColor: "#D8D0C8",
  cyanShare: 15,
  violetShare: 10,
  exposure: 140,
  bloom: 75,
  haze: 60,
  fibres: 100,
  dust: 50,
  stars: 50,
  grain: 12,
  vignette: 10,
  flowSpeed: 40,
  flicker: 30,
  breathe: 6,
  breathePeriod: 6000,
  twist: 2,
  hover: 100,
};
type Advanced = typeof DEFAULT_ADVANCED;

export interface LumenCinchProps {
  background?: string;
  baseColor?: string;
  accentColor?: string;
  speed?: number;
  scale?: number;
  density?: number;
  pinch?: number;
  fringe?: number;
  placement?: Partial<Placement>;
  advanced?: Partial<Advanced>;
  style?: CSSProperties;
}

type RGB = [number, number, number];
const COLOR_CACHE = new Map<string, { c: RGB; a: number } | null>();

function parseColorA(input: unknown, fallback: RGB): { c: RGB; a: number } {
  if (typeof input !== "string") return { c: fallback, a: 1 };
  let hit = COLOR_CACHE.get(input);
  if (hit === undefined) {
    hit = parseColorRaw(input);
    COLOR_CACHE.set(input, hit);
  }
  return hit ?? { c: fallback, a: 1 };
}

function parseColor(input: unknown, fallback: RGB): RGB {
  return parseColorA(input, fallback).c;
}

function parseColorRaw(raw: string): { c: RGB; a: number } | null {
  let s = raw.trim();
  const v = /^var\(\s*--[^,]+,\s*(.+)\)$/.exec(s);
  if (v) s = v[1].trim();
  if (s[0] === "#") {
    const h = s.slice(1);
    const x = (t: string) => parseInt(t, 16) / 255;
    let c: RGB;
    let a = 1;
    if (h.length === 3 || h.length === 4) {
      c = [x(h[0] + h[0]), x(h[1] + h[1]), x(h[2] + h[2])];
      if (h.length === 4) a = x(h[3] + h[3]);
    } else if (h.length === 6 || h.length === 8) {
      c = [x(h.slice(0, 2)), x(h.slice(2, 4)), x(h.slice(4, 6))];
      if (h.length === 8) a = x(h.slice(6, 8));
    } else return null;
    return c.every(Number.isFinite) && Number.isFinite(a) ? { c, a } : null;
  }
  const m = /^(rgba?|hsla?)\(([^)]*)\)$/i.exec(s);
  if (!m) return null;
  const parts = m[2].split(/[\s,/]+/).filter(Boolean);
  if (parts.length < 3) return null;
  const pn = (p: string, scale: number) =>
    p.endsWith("%") ? (parseFloat(p) / 100) * scale : parseFloat(p);
  const a = parts.length > 3 ? pn(parts[3], 1) : 1;
  let rgb: RGB;
  if (m[1].toLowerCase().startsWith("rgb")) {
    rgb = [pn(parts[0], 255) / 255, pn(parts[1], 255) / 255, pn(parts[2], 255) / 255];
  } else {
    const hh = (((parseFloat(parts[0]) % 360) + 360) % 360) / 360;
    const ss = pn(parts[1], 1);
    const ll = pn(parts[2], 1);
    const q = ll < 0.5 ? ll * (1 + ss) : ll + ss - ll * ss;
    const p = 2 * ll - q;
    const f = (t: number) => {
      t = (t + 1) % 1;
      if (t < 1 / 6) return p + (q - p) * 6 * t;
      if (t < 1 / 2) return q;
      if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
      return p;
    };
    rgb = [f(hh + 1 / 3), f(hh), f(hh - 1 / 3)];
  }
  if (!rgb.every(Number.isFinite) || !Number.isFinite(a)) return null;
  return {
    c: rgb.map((c) => Math.min(1, Math.max(0, c))) as RGB,
    a: Math.min(1, Math.max(0, a)),
  };
}

function asLight(c: RGB): RGB {
  const f = (v: number) => -Math.log(1 - Math.min(v, 0.96) * 0.97);
  return [f(c[0]), f(c[1]), f(c[2])];
}

function num(v: unknown, d: number, lo = -Infinity, hi = Infinity): number {
  const n = typeof v === "number" && Number.isFinite(v) ? v : d;
  return Math.min(hi, Math.max(lo, n));
}

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function sameProps(a: LumenCinchProps, b: LumenCinchProps | null): boolean {
  if (!b) return false;
  const ka = Object.keys(a) as (keyof LumenCinchProps)[];
  if (ka.length !== Object.keys(b).length) return false;
  for (const k of ka) {
    const x = a[k];
    const y = b[k];
    if (x === y || k === "style") continue;
    if (x && y && typeof x === "object" && typeof y === "object") {
      const ox = x as Record<string, unknown>;
      const oy = y as Record<string, unknown>;
      const kx = Object.keys(ox);
      if (kx.length !== Object.keys(oy).length) return false;
      for (const kk of kx) if (ox[kk] !== oy[kk]) return false;
      continue;
    }
    return false;
  }
  return true;
}

let envBytes: Uint8Array | null = null;
function envData(): Uint8Array {
  if (envBytes) return envBytes;
  const s = atob(ENV_B64);
  const out = new Uint8Array(ENV_U * ENV_Y);
  for (let i = 0; i < out.length && i < s.length; i++) out[i] = s.charCodeAt(i);
  envBytes = out;
  return out;
}

function buildFibres(
  nBright: number,
  nBed: number,
  seed: number
): { bright: Uint8Array; bed: Uint8Array } {
  const rnd = mulberry32(seed * 9973 + 17);
  const span = FIB_U1 - FIB_U0;
  const lay = (
    acc: Float32Array,
    ch: number,
    stride: number,
    u: number,
    sig: number,
    amp: number,
    gate: number
  ) => {
    const x = ((u - FIB_U0) / span) * FIB_W;
    const k1 = 1 + Math.floor(rnd() * 3);
    const k2 = 4 + Math.floor(rnd() * 6);
    const k3 = 11 + Math.floor(rnd() * 14);
    const p1 = rnd();
    const p2 = rnd();
    const p3 = rnd();
    const x0 = Math.floor(x - 3 * sig);
    const x1 = Math.ceil(x + 3 * sig);
    const wts: number[] = [];
    for (let xi = x0; xi <= x1; xi++) {
      wts.push(Math.exp(-0.5 * ((xi + 0.5 - x) / sig) ** 2) / (sig * 2.5066));
    }
    for (let row = 0; row < FIB_H; row++) {
      const s = row / FIB_H;
      const n =
        0.5 * Math.sin(2 * Math.PI * (k1 * s + p1)) +
        0.32 * Math.sin(2 * Math.PI * (k2 * s + p2)) +
        0.18 * Math.sin(2 * Math.PI * (k3 * s + p3));
      const t = Math.min(1, Math.max(0, (n + gate) / 0.8));
      const a = amp * t * t * (3 - 2 * t);
      if (a <= 0.002) continue;
      for (let xi = x0, k = 0; xi <= x1; xi++, k++) {
        if (xi < 0 || xi >= FIB_W) continue;
        acc[(row * FIB_W + xi) * stride + ch] += a * wts[k];
      }
    }
  };
  const accB = new Float32Array(FIB_W * FIB_H * 4);
  for (let f = 0; f < nBright; f++) {
    const u = -0.05 + 1.1 * ((f + rnd()) / nBright);
    const r = rnd();
    const ch = r < 0.4 ? 0 : r < 0.62 ? 1 : r < 0.82 ? 2 : 3;
    lay(accB, ch, 4, u, 0.8 + 0.7 * rnd(), 0.35 + 0.65 * rnd(), 0.02);
  }
  const accD = new Float32Array(FIB_W * FIB_H);
  for (let f = 0; f < nBed; f++) {
    lay(accD, 0, 1, -0.06 + 1.12 * rnd(), 0.6 + 0.5 * rnd(), 0.2 + 0.6 * rnd(), 0.35);
  }
  const enc = (acc: Float32Array) => {
    const out = new Uint8Array(acc.length);
    for (let i = 0; i < acc.length; i++) {
      out[i] = Math.min(255, Math.round(Math.sqrt(Math.min(1, acc[i] * 1.6)) * 255));
    }
    return out;
  };
  return { bright: enc(accB), bed: enc(accD) };
}

// ── GLSL ────────────────────────────────────────────────────────────────────
const HEAD = `#version 300 es
precision highp float;
precision highp int;
`;

const FLOW_GLSL = `
uniform vec4 uFc[7];
uniform vec4 uShape;
uniform vec4 uMap;
uniform vec4 uMap2;
uniform vec2 uFrame;
uniform vec4 uDof;
uniform sampler2D uEnv;
const float PW = ${PW.toFixed(7)};
const float WAIST0 = ${WAIST0.toFixed(3)};
const float PINCH_SIGMA = ${PINCH_SIGMA.toFixed(3)};

uint hu(uint x) { x ^= x >> 16; x *= 0x7feb352du; x ^= x >> 15; x *= 0x846ca68bu; x ^= x >> 16; return x; }
vec4 h4(uint x) {
    uint a = hu(x); uint b = hu(a ^ 0x9e3779b9u); uint c = hu(b ^ 0x85ebca6bu); uint d = hu(c ^ 0xc2b2ae35u);
    return vec4(float(a >> 8u), float(b >> 8u), float(c >> 8u), float(d >> 8u)) * (1.0 / 16777216.0);
}

vec4 coefY(float y) {
    float yc = clamp(y, 0.0, 1.0);
    float t = yc - 0.5;
    vec4 a = uFc[6];
    vec4 da = vec4(0.0);
    for (int j = 5; j >= 0; j--) { da = da * t + a; a = a * t + uFc[j]; }
    float dy = y - yc;
    return a + da * (sign(dy) * 0.15 * (1.0 - exp(-abs(dy) / 0.15)));
}
vec2 cub(vec4 a, float u) {
    float uc = clamp(u, -0.25, 1.25);
    float d = a.y + uc * (2.0 * a.z + 3.0 * uc * a.w);
    float v = a.x + uc * (a.y + uc * (a.z + uc * a.w));
    return vec2(v + d * (u - uc), d);
}
struct Row { vec4 a; float c; float wy; };
Row rowAt(float y) {
    Row r;
    float yb = y - uShape.w;
    r.a = coefY(yb);
    r.c = (uShape.x - uShape.y) * cub(r.a, 0.5).x + uShape.y;
    float g = (yb - WAIST0) / PINCH_SIGMA;
    r.wy = 1.0 + (uShape.z - 1.0) * exp(-g * g);
    return r;
}
vec2 laneX(Row r, float u) {
    vec2 f = cub(r.a, u);
    vec2 g = cub(r.a, 1.0 - u);
    float x = uShape.x * f.x - uShape.y * g.x + uShape.y;
    float d = uShape.x * f.y + uShape.y * g.y;
    return vec2(r.c + (x - r.c) * r.wy, max(d * r.wy, 0.02));
}
vec2 worldAt(float u, float y) {
    return vec2(PW * laneX(rowAt(y), u).x, y);
}
float dofAt(float y) {
    float d = max(abs(y - uDof.x) - uDof.y, 0.0);
    return uDof.z * pow(d, 1.3);
}
float endsAt(float y) {
    return smoothstep(0.03, 0.2, max(abs(y - uDof.x) - uDof.y, 0.0));
}
vec2 toScreen(vec2 w) {
    vec2 q = (w - vec2(PW * 0.5, 0.5)) * uMap2.x;
    vec2 r = vec2(q.x * uMap.x - q.y * uMap.y, q.x * uMap.y + q.y * uMap.x);
    float k = uMap.w / max(uMap.w - r.y * sin(uMap.z), 1.0);
    return uMap2.yz + vec2(r.x, r.y * cos(uMap.z)) * k;
}
vec2 toWorld(vec2 s) {
    vec2 v = s - uMap2.yz;
    float st = sin(uMap.z);
    float ry = v.y * uMap.w / max(cos(uMap.z) * uMap.w + v.y * st, 1.0);
    float k = uMap.w / max(uMap.w - ry * st, 1.0);
    vec2 r = vec2(v.x / k, ry);
    vec2 q = vec2(r.x * uMap.x + r.y * uMap.y, -r.x * uMap.y + r.y * uMap.x);
    return q / uMap2.x + vec2(PW * 0.5, 0.5);
}
vec4 toClip(vec2 s) {
    return vec4(s.x / uFrame.x * 2.0 - 1.0, 1.0 - s.y / uFrame.y * 2.0, 0.0, 1.0);
}
float envRow(float u, float y) {
    vec2 tc = vec2(((u - ${ENV_U0.toFixed(2)}) / ${(ENV_U1 - ENV_U0).toFixed(2)} * ${(ENV_U - 1).toFixed(1)} + 0.5) / ${ENV_U.toFixed(1)},
                   (y * ${(ENV_Y - 1).toFixed(1)} + 0.5) / ${ENV_Y.toFixed(1)});
    return texture(uEnv, tc).r;
}
float envAt(float u, float y) {
    float yc = clamp(y, 0.0, 1.0);
    float e = envRow(u, yc);
    float d = abs(y - yc);
    if (d > 0.0) {
        float yi = yc < 0.5 ? 0.04 : 0.96;
        float slope = (e - envRow(u, yi)) / 0.04;
        e = max(e + slope * 0.08 * (1.0 - exp(-d / 0.08)), 0.0);
    }
    float edge = smoothstep(${ENV_U0.toFixed(2)}, ${(ENV_U0 + 0.1).toFixed(2)}, u) * (1.0 - smoothstep(${(ENV_U1 - 0.1).toFixed(2)}, ${ENV_U1.toFixed(2)}, u));
    return e * e * ${ENV_MAX.toFixed(2)} * edge / (1.0 + 1.5 * d * d / (d + 0.15));
}
`;

const GLINT_VS =
  HEAD +
  FLOW_GLSL +
  `
uniform vec4 uGl;
uniform vec4 uGl2;
uniform vec4 uGl3;
uniform vec4 uGl4;
uniform vec3 uCoreE;
uniform vec3 uBaseE;
uniform vec3 uAccE;
uniform vec3 uVioE;
out vec4 vA;
out float vSc;
out vec3 vCore;
out vec3 vHalo;
out float vI;
const int SEG = ${GLINT_SEG};
void main() {
    int corner = gl_VertexID % 6;
    int seg = gl_VertexID / 6;
    int rowOff = (corner == 2 || corner == 4 || corner == 5) ? 1 : 0;
    float side = (corner == 1 || corner == 3 || corner == 5) ? 1.0 : -1.0;
    uint inst = uint(gl_InstanceID);
    uint NS = uint(uGl.y);
    uint lane = inst / NS;
    uint slot = inst - lane * NS;
    uint sd = uint(uGl2.w) * 0x9E3779B1u;
    vec4 hl = h4(lane * 0x27d4eb2du + sd);
    float u = mix(-0.08, 1.08, (float(lane) + 0.5 + (hl.x - 0.5) * 0.9) / uGl.x);
    float cell = uGl.z;
    float P = uGl2.x;
    float m = (float(slot) + hl.y) * cell - uGl2.y * (0.8 + 0.4 * hl.z);
    float cyc = floor(m / P);
    float mw = m - cyc * P;
    uint cu = uint(int(cyc) + 65536);
    vec4 hs = h4(inst * 0x165667b1u + cu * 0x61c88647u + sd);
    vec4 hs2 = h4(hu(inst ^ 0x5bd1e995u) + cu * 0x2545f491u + sd);
    float yc = uGl.w + mw;
    float flank = smoothstep(0.25, 0.5, abs(u - 0.5));
    float wq = hs.w * (1.0 - 0.75 * flank);
    float spread = laneX(rowAt(yc), u).y / 0.38;
    float len = cell * (0.12 + 0.5 * hs.y * hs.y) * (1.0 + 2.0 * wq * wq) * pow(max(spread, 0.5), 0.9);
    float env = envAt(u, yc);
    float fade = smoothstep(0.0, 0.25, mw) * smoothstep(0.0, 0.25, P - mw);
    if (hs.x > uGl2.z || env * fade < 0.004) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }

    float tau = float(seg + rowOff) / float(SEG);
    float y = yc + (tau - 0.5) * len;
    vec2 lx = laneX(rowAt(y), u);
    vec2 w0 = vec2(PW * lx.x, y);
    vec2 s0 = toScreen(w0);
    vec2 s1 = toScreen(worldAt(u, y + 0.004));
    vec2 t = s1 - s0;
    t = t / max(length(t), 1e-5);
    vec2 n = vec2(-t.y, t.x);
    float a = sin(3.14159265 * tau);
    a *= a;
    float dofPx = dofAt(y) * uMap2.x;
    float wU = 0.003 * pow(12.0, wq);
    float body = max(uGl3.x, wU * lx.y * PW * uMap2.x) * (0.35 + 0.65 * sqrt(a));
    float sig = sqrt(body * body + dofPx * dofPx);
    vSc = sqrt(uGl3.x * uGl3.x + dofPx * dofPx);
    float delta = (uGl4.w + uGl4.z * dofPx) * (u < 0.5 ? -1.0 : 1.0);
    float ext = 3.0 * sig + abs(delta) + 1.0;
    gl_Position = toClip(s0 + n * side * ext);
    vA = vec4(side * ext, tau, sig, delta);
    float fl = 1.0 - uGl4.x + uGl4.x * (0.5 + 0.5 * sin(6.2831853 * (uGl4.y * (0.15 + 0.5 * hs2.x) + hs2.y)));
    vI = uGl3.y * env * fade * fl * (0.25 + 0.75 * hs.z * hs.z) * (body / sig);
    float ends = endsAt(yc);
    float cool = 2.0 * ends;
    float hj = hs2.w - 0.5;
    vec3 halo = uBaseE * vec3(1.0, 1.0 + 0.9 * hj, 1.0 + 1.2 * hj);
    vec3 core = uCoreE;
    float slim = 1.0 - smoothstep(0.35, 0.6, wq);
    if (hs2.z < uGl3.z * cool * slim) { halo = uAccE; core = mix(uCoreE, uAccE, 0.7); }
    else if (hs2.z < (uGl3.z + uGl3.w) * cool * slim) { halo = uVioE; core = mix(uCoreE, uVioE, 0.7); }
    float clump = smoothstep(0.5, 0.85, wq);
    vCore = core * (uGl3.x / vSc) * 0.6;
    vHalo = mix(halo, core * 0.6, clump);
}
`;

const GLINT_FS =
  HEAD +
  `
in vec4 vA;
in float vSc;
in vec3 vCore;
in vec3 vHalo;
in float vI;
uniform float uOut;
out vec4 o;
void main() {
    float a = sin(3.14159265 * vA.y);
    a *= a;
    float s = max(vA.z, 0.3);
    float sc = max(min(vSc, s), 0.3);
    vec3 d = vec3(vA.x - vA.w, vA.x, vA.x + vA.w);
    vec3 E = vI * a * (vCore * exp(-0.5 * d * d / (sc * sc)) * sqrt(a) + vHalo * exp(-0.5 * d * d / (s * s)));
    o = vec4(clamp(E, vec3(0.0), vec3(64.0)) * uOut, 0.0);
}
`;

const DUST_VS =
  HEAD +
  FLOW_GLSL +
  `
uniform vec4 uDu;
uniform vec4 uDu2;
uniform vec3 uDustE;
out vec3 vC;
void main() {
    uint id = uint(gl_VertexID);
    uint sd = uint(uDu2.x) * 0x297a2d39u;
    vec4 h = h4(id * 0x2c1b3c6du + sd);
    vec4 h2 = h4(hu(id ^ 0x51ed270bu) + sd);
    float u = mix(-0.03, 1.03, h.w);
    float spray = 0.0;
    if (h.x < uDu2.w) {
        float o = 0.13 * h2.y * h2.y;
        u = h2.x < 0.5 ? -0.02 - o : 1.02 + o;
        spray = h2.y;
    }
    float P = uDu.x;
    float m = h.y * P - uDu.y * (0.25 + 0.15 * h.z);
    float mw = m - floor(m / P) * P;
    float y = uDu2.z + mw;
    vec2 wd = worldAt(u, y);
    vec2 s = toScreen(wd);
    float tw = max(0.0, 0.55 + 0.45 * sin(6.2831853 * (uDu2.y * (0.3 + 1.4 * h2.z) + h2.w)));
    float fade = smoothstep(0.0, 0.2, mw) * smoothstep(0.0, 0.2, P - mw);
    float b = uDu.w * tw * fade * (0.25 + 0.75 * h.z) * (1.0 - 0.8 * spray);
    gl_PointSize = uDu.z * (0.8 + 0.7 * h2.x * h2.x);
    gl_Position = b < 0.003 ? vec4(2.0, 2.0, 2.0, 1.0) : toClip(s);
    vC = uDustE * b;
}
`;

const DUST_FS =
  HEAD +
  `
in vec3 vC;
uniform float uOut;
out vec4 o;
void main() {
    vec2 r = gl_PointCoord - 0.5;
    o = vec4(vC * exp(-dot(r, r) * 5.0) * uOut, 0.0);
}
`;

const QUAD_VS =
  HEAD +
  `
in vec2 aPos;
void main() { gl_Position = vec4(aPos, 0.0, 1.0); }
`;

const DOWN_FS =
  HEAD +
  `
uniform sampler2D uSrc;
uniform vec2 uSrcPx;
uniform vec2 uDstRes;
out vec4 o;
void main() {
    vec2 uv = gl_FragCoord.xy / uDstRes;
    vec2 d = uSrcPx;
    o = 0.25 * (texture(uSrc, uv + vec2(-d.x, -d.y)) + texture(uSrc, uv + vec2(d.x, -d.y)) +
                texture(uSrc, uv + vec2(-d.x, d.y)) + texture(uSrc, uv + d));
}
`;

const BLUR_FS =
  HEAD +
  `
uniform sampler2D uSrc;
uniform vec2 uStep;
uniform vec2 uDstRes;
out vec4 o;
void main() {
    vec2 uv = gl_FragCoord.xy / uDstRes;
    vec4 acc = texture(uSrc, uv) * 0.16;
    float w[5] = float[5](0.1478, 0.1078, 0.0688, 0.0384, 0.0187);
    for (int i = 0; i < 5; i++) {
        vec2 off = uStep * float(i + 1);
        acc += (texture(uSrc, uv + off) + texture(uSrc, uv - off)) * w[i];
    }
    o = acc / (0.16 + 2.0 * 0.3815);
}
`;

const FIELD_FS =
  HEAD +
  FLOW_GLSL +
  `
uniform sampler2D uFib;
uniform sampler2D uBed;
uniform vec2 uBuf;
uniform vec4 uFibP;
uniform vec3 uMidE;
uniform vec3 uK0;
uniform vec3 uK1;
uniform vec3 uK2;
uniform vec3 uK3;
uniform vec3 uK2s;
uniform vec3 uK3s;
uniform vec4 uHazeN;
uniform vec3 uCoreN;
uniform vec3 uBaseN;
uniform vec2 uField;
out vec4 o;
const float FIB_SPAN = ${(FIB_U1 - FIB_U0).toFixed(3)};
void main() {
    float pxc = uMap2.w;
    vec2 css = vec2(gl_FragCoord.x, uBuf.y - gl_FragCoord.y) / pxc;
    vec2 w = toWorld(css);
    float y = w.y;
    Row r = rowAt(y);
    float xf = w.x / PW;
    float xl = laneX(r, ${(ENV_U0 - 0.02).toFixed(2)}).x;
    float xr = laneX(r, ${(ENV_U1 + 0.02).toFixed(2)}).x;
    if (xf < min(xl, xr) || xf > max(xl, xr)) { o = vec4(0.0); return; }
    float x0 = laneX(r, 0.0).x;
    float x1 = laneX(r, 1.0).x;
    float u = (xf - x0) / max(x1 - x0, 1e-3);
    vec2 f = laneX(r, u);
    u -= (f.x - xf) / f.y;
    f = laneX(r, u);
    u -= (f.x - xf) / f.y;
    f = laneX(r, u);

    float env = envAt(u, y) * uField.x;
    if (env < 1e-3) { o = vec4(0.0); return; }
    float envB = env * sqrt(env / 0.8);
    float devPerWorld = uMap2.x * pxc;
    float pxPerU = f.y * PW * devPerWorld;
    float dofPx = dofAt(y) * devPerWorld;
    float hairPx = uDof.w * pxc;
    float texPerPx = ${FIB_W.toFixed(1)} / FIB_SPAN / pxPerU;
    float lod = log2(max(1.0, max(texPerPx, 3.4 * sqrt(hairPx * hairPx + dofPx * dofPx) * texPerPx)));
    float cs = endsAt(y);
    vec2 tc = vec2((u - ${FIB_U0.toFixed(3)}) / FIB_SPAN, (y + uFibP.x) / ${FIB_PERIOD.toFixed(2)});
    float dU = uFibP.w * dofPx / pxPerU / FIB_SPAN * (u < 0.5 ? -1.0 : 1.0);
    vec4 fr = textureLod(uFib, tc - vec2(dU, 0.0), lod);
    vec4 fg = textureLod(uFib, tc, lod);
    vec4 fb = textureLod(uFib, tc + vec2(dU, 0.0), lod);
    fr *= fr; fg *= fg; fb *= fb;
    float bed = textureLod(uBed, tc, lod).r;
    float wh = smoothstep(0.5, 1.8, env) * mix(0.35, 1.0, cs);
    vec3 fib = vec3(fr.x, fg.x, fb.x) * uK0 + vec3(fr.y, fg.y, fb.y) * mix(uK1, uK0, wh)
             + vec3(fr.z, fg.z, fb.z) * mix(uK2s, uK2, cs) + vec3(fr.w, fg.w, fb.w) * mix(uK3s, uK3, cs);
    vec3 tint = mix(mix(vec3(1.0), uHazeN.rgb / max(uCoreN, vec3(0.05)), 0.7), vec3(1.0), wh);
    vec3 E = (fib * tint * uFibP.z * env / 0.8 + uMidE * (bed * bed * uFibP.y * (1.0 - 0.6 * cs))) * envB;
    vec3 haze = uHazeN.w * mix(mix(uHazeN.rgb, uBaseN, 0.1), uCoreN, wh * 0.7);
    E += haze * mix(env, envB, 0.5) * mix(1.0, 0.15, cs);
    if (any(isnan(E)) || any(isinf(E))) E = vec3(0.0);
    o = vec4(min(E, vec3(64.0)) * uField.y, 0.0);
}
`;

const COMP_FS =
  HEAD +
  `
uniform sampler2D uScene;
uniform sampler2D uBloomA;
uniform sampler2D uBloomB;
uniform vec2 uBuf;
uniform vec4 uLook;
uniform vec4 uBg;
uniform vec4 uFx;
uniform vec3 uDustE;
uniform float uSeed;
out vec4 o;
uint hu(uint x) { x ^= x >> 16; x *= 0x7feb352du; x ^= x >> 15; x *= 0x846ca68bu; x ^= x >> 16; return x; }
vec4 h4(uint x) {
    uint a = hu(x); uint b = hu(a ^ 0x9e3779b9u); uint c = hu(b ^ 0x85ebca6bu); uint d = hu(c ^ 0xc2b2ae35u);
    return vec4(float(a >> 8u), float(b >> 8u), float(c >> 8u), float(d >> 8u)) * (1.0 / 16777216.0);
}
void main() {
    float pxc = uLook.w;
    vec2 css = vec2(gl_FragCoord.x, uBuf.y - gl_FragCoord.y) / pxc;
    vec2 uv = gl_FragCoord.xy / uBuf;
    vec3 E = (texture(uScene, uv).rgb * (1.0 - uLook.y) + uLook.y * (0.5 * texture(uBloomA, uv).rgb + 0.5 * texture(uBloomB, uv).rgb)) * uLook.z;
    vec3 lit = 1.0 - exp(-E * uLook.x);

    vec2 cell = floor(css / 14.0);
    vec4 hs = h4(uint(int(cell.x) + 4096) * 0x8da6b343u + uint(int(cell.y) + 4096) * 0xd8163841u + uint(uSeed) * 0xcb1ab31fu);
    float star = 0.0;
    if (hs.x < uFx.z) {
        vec2 c = (cell + 0.15 + 0.7 * hs.yz) * 14.0;
        vec2 dd = (css - c) * pxc;
        float rad = 0.35 * pxc + 0.2;
        float tw = 0.8 + 0.2 * sin(uFx.w * (0.4 + hs.w) * 2.0 + hs.y * 40.0);
        star = (0.08 + 0.55 * hs.w * hs.w * hs.w) * tw * exp(-dot(dd, dd) / (2.0 * rad * rad));
    }
    lit = 1.0 - (1.0 - lit) * (1.0 - star * uDustE / max(max(uDustE.r, uDustE.g), max(uDustE.b, 1e-3)));

    float la = max(max(lit.r, lit.g), lit.b);
    vec3 rgb = lit + uBg.rgb * uBg.a * (1.0 - lit);
    float al = uBg.a + la * (1.0 - uBg.a);
    float vd = length(uv - 0.5) * 1.4142;
    rgb *= 1.0 - uFx.y * smoothstep(0.35, 1.0, vd);
    vec4 hg = h4(uint(gl_FragCoord.x) * 0x9e3779b1u + uint(gl_FragCoord.y) * 0x85ebca77u + uint(uFx.w * 24.0) * 0xc2b2ae3du);
    rgb += (hg.x - 0.5) * uFx.x * al;
    o = vec4(clamp(rgb, 0.0, al), al);
}
`;

// ── GL plumbing ─────────────────────────────────────────────────────────────
function compile(gl: WebGL2RenderingContext, vs: string, fs: string): WebGLProgram {
  const sh = (type: number, src: string) => {
    const s = gl.createShader(type);
    if (!s) throw new Error("createShader failed");
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) {
      const log = gl.getShaderInfoLog(s) || "shader compile failed";
      gl.deleteShader(s);
      throw new Error(log);
    }
    return s;
  };
  const p = gl.createProgram();
  if (!p) throw new Error("createProgram failed");
  const v = sh(gl.VERTEX_SHADER, vs);
  const f = sh(gl.FRAGMENT_SHADER, fs);
  gl.attachShader(p, v);
  gl.attachShader(p, f);
  gl.bindAttribLocation(p, 0, "aPos");
  gl.linkProgram(p);
  gl.deleteShader(v);
  gl.deleteShader(f);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) {
    throw new Error(gl.getProgramInfoLog(p) || "link failed");
  }
  return p;
}

class Uniforms {
  private loc = new Map<string, WebGLUniformLocation | null>();
  private last = new Map<string, Float64Array>();
  constructor(
    private gl: WebGL2RenderingContext,
    private prog: WebGLProgram
  ) {}
  private get(name: string) {
    let l = this.loc.get(name);
    if (l === undefined) {
      l = this.gl.getUniformLocation(this.prog, name);
      this.loc.set(name, l);
    }
    return l;
  }
  private changed(name: string, a: number, b = 0, c = 0, d = 0) {
    let v = this.last.get(name);
    if (!v) {
      v = new Float64Array([NaN, NaN, NaN, NaN]);
      this.last.set(name, v);
    }
    if (v[0] === a && v[1] === b && v[2] === c && v[3] === d) return false;
    v[0] = a;
    v[1] = b;
    v[2] = c;
    v[3] = d;
    return true;
  }
  f1(n: string, a: number) {
    if (this.changed(n, a)) this.gl.uniform1f(this.get(n), a);
  }
  f2(n: string, a: number, b: number) {
    if (this.changed(n, a, b)) this.gl.uniform2f(this.get(n), a, b);
  }
  f3(n: string, a: number, b: number, c: number) {
    if (this.changed(n, a, b, c)) this.gl.uniform3f(this.get(n), a, b, c);
  }
  f4(n: string, a: number, b: number, c: number, d: number) {
    if (this.changed(n, a, b, c, d)) this.gl.uniform4f(this.get(n), a, b, c, d);
  }
  i1(n: string, a: number) {
    if (this.changed(n, a, -1)) this.gl.uniform1i(this.get(n), a);
  }
  v4(n: string, data: Float32Array) {
    if (this.changed(n, -7, data.length)) this.gl.uniform4fv(this.get(n), data);
  }
}

interface Target {
  tex: WebGLTexture;
  fbo: WebGLFramebuffer;
  w: number;
  h: number;
}

interface FrameMap {
  unit: number;
  cx: number;
  cy: number;
  ca: number;
  sa: number;
  tilt: number;
  persp: number;
}

function frameToWorld(m: FrameMap, sx: number, sy: number): [number, number] {
  const vx = sx - m.cx;
  const vy = sy - m.cy;
  const st = Math.sin(m.tilt);
  const ry = (vy * m.persp) / Math.max(Math.cos(m.tilt) * m.persp + vy * st, 1);
  const k = m.persp / Math.max(m.persp - ry * st, 1);
  const rx = vx / k;
  const qx = rx * m.ca + ry * m.sa;
  const qy = -rx * m.sa + ry * m.ca;
  return [qx / m.unit + PW * 0.5, qy / m.unit + 0.5];
}

type Shape = [number, number, number, number];

function shapeOf(p: LumenCinchProps, adv: Advanced, ph: number, out: Shape): Shape {
  const lean0 = num(adv.lean, DEFAULT_ADVANCED.lean, 0, 200) / 100;
  const lean =
    lean0 + (num(adv.twist, DEFAULT_ADVANCED.twist, 0, 20) / 100) * 5 * Math.sin(ph) * (lean0 > 0 ? 1 : 0);
  out[0] = (1 + lean) / 2;
  out[1] = (1 - lean) / 2;
  out[2] =
    (1.5 - num(p.pinch, DEFAULTS.pinch, 0, 100) / 100) *
    (1 + (num(adv.breathe, DEFAULT_ADVANCED.breathe, 0, 30) / 100) * Math.sin(ph));
  out[3] = num(adv.waistY, DEFAULT_ADVANCED.waistY, 30, 70) / 100 - WAIST0;
  return out;
}

const HIT_A = new Float64Array(4);
const HIT_DA = new Float64Array(4);
const HIT_ROW = { a: new Float64Array(4), c: 0, wy: 1 };
const HIT_CUB = [0, 0];

function hitCoefY(y: number, out: Float64Array) {
  const yc = Math.min(1, Math.max(0, y));
  const t = yc - 0.5;
  for (let i = 0; i < 4; i++) {
    HIT_A[i] = FLOW_COEF[24 + i];
    HIT_DA[i] = 0;
  }
  for (let j = 5; j >= 0; j--) {
    for (let i = 0; i < 4; i++) {
      HIT_DA[i] = HIT_DA[i] * t + HIT_A[i];
      HIT_A[i] = HIT_A[i] * t + FLOW_COEF[j * 4 + i];
    }
  }
  const dy = y - yc;
  const run = Math.sign(dy) * 0.15 * (1 - Math.exp(-Math.abs(dy) / 0.15));
  for (let i = 0; i < 4; i++) out[i] = HIT_A[i] + HIT_DA[i] * run;
}

function hitCub(a: Float64Array, u: number): number[] {
  const uc = Math.min(1.25, Math.max(-0.25, u));
  const d = a[1] + uc * (2 * a[2] + 3 * uc * a[3]);
  const v = a[0] + uc * (a[1] + uc * (a[2] + uc * a[3]));
  HIT_CUB[0] = v + d * (u - uc);
  HIT_CUB[1] = d;
  return HIT_CUB;
}

function hitRowAt(sh: Shape, y: number) {
  const yb = y - sh[3];
  hitCoefY(yb, HIT_ROW.a);
  HIT_ROW.c = (sh[0] - sh[1]) * hitCub(HIT_ROW.a, 0.5)[0] + sh[1];
  const g = (yb - WAIST0) / PINCH_SIGMA;
  HIT_ROW.wy = 1 + (sh[2] - 1) * Math.exp(-g * g);
}

const HIT_LANE = [0, 0];
function hitLaneX(sh: Shape, u: number): number[] {
  const r = HIT_ROW;
  const [fx, fd] = hitCub(r.a, u);
  const [gx, gd] = hitCub(r.a, 1 - u);
  const x = sh[0] * fx - sh[1] * gx + sh[1];
  const d = sh[0] * fd + sh[1] * gd;
  HIT_LANE[0] = r.c + (x - r.c) * r.wy;
  HIT_LANE[1] = Math.max(d * r.wy, 0.02);
  return HIT_LANE;
}

function hitEnvRow(env: Uint8Array, u: number, y: number): number {
  const fx = Math.min(ENV_U - 1, Math.max(0, ((u - ENV_U0) / (ENV_U1 - ENV_U0)) * (ENV_U - 1)));
  const fy = Math.min(ENV_Y - 1, Math.max(0, y * (ENV_Y - 1)));
  const x0 = Math.min(ENV_U - 2, Math.floor(fx));
  const y0 = Math.min(ENV_Y - 2, Math.floor(fy));
  const tx = fx - x0;
  const ty = fy - y0;
  const at = (x: number, yy: number) => env[yy * ENV_U + x] / 255;
  const top = at(x0, y0) * (1 - tx) + at(x0 + 1, y0) * tx;
  const bot = at(x0, y0 + 1) * (1 - tx) + at(x0 + 1, y0 + 1) * tx;
  return top * (1 - ty) + bot * ty;
}

function hitEnvAt(env: Uint8Array, u: number, y: number): number {
  const yc = Math.min(1, Math.max(0, y));
  let e = hitEnvRow(env, u, yc);
  const d = Math.abs(y - yc);
  if (d > 0) {
    const slope = (e - hitEnvRow(env, u, yc < 0.5 ? 0.04 : 0.96)) / 0.04;
    e = Math.max(e + slope * 0.08 * (1 - Math.exp(-d / 0.08)), 0);
  }
  const ss = (a: number, b: number, x: number) => {
    const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
    return t * t * (3 - 2 * t);
  };
  const edge = ss(ENV_U0, ENV_U0 + 0.1, u) * (1 - ss(ENV_U1 - 0.1, ENV_U1, u));
  return (e * e * ENV_MAX * edge) / (1 + (1.5 * d * d) / (d + 0.15));
}

function lightAt(env: Uint8Array, sh: Shape, wx: number, wy: number): number {
  hitRowAt(sh, wy);
  const xf = wx / PW;
  const xl = hitLaneX(sh, ENV_U0 - 0.02)[0];
  const xr = hitLaneX(sh, ENV_U1 + 0.02)[0];
  if (xf < Math.min(xl, xr) || xf > Math.max(xl, xr)) return 0;
  const x0 = hitLaneX(sh, 0)[0];
  const x1 = hitLaneX(sh, 1)[0];
  let u = (xf - x0) / Math.max(x1 - x0, 1e-3);
  for (let i = 0; i < 2; i++) {
    const [fx, fd] = hitLaneX(sh, u);
    u -= (fx - xf) / fd;
  }
  return Math.max(
    hitEnvAt(env, u - LANE_REACH, wy),
    hitEnvAt(env, u, wy),
    hitEnvAt(env, u + LANE_REACH, wy)
  );
}

// ── LumenCinch Component ────────────────────────────────────────────────────
function LumenCinch(props: LumenCinchProps) {
  props = withMovedControls(props);
  const {
    background = DEFAULTS.background,
    baseColor = DEFAULTS.baseColor,
    accentColor = DEFAULTS.accentColor,
    speed = DEFAULTS.speed,
    scale = DEFAULTS.scale,
    density = DEFAULTS.density,
    pinch = DEFAULTS.pinch,
    fringe = DEFAULTS.fringe,
    style,
  } = props;
  void [baseColor, accentColor, speed, scale, density, pinch, fringe];
  const rootRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const propsRef = useRef(props);
  propsRef.current = props;
  const wakeRef = useRef<() => void>(() => {});
  const [gpu, setGpu] = useState(false);

  useEffect(() => {
    wakeRef.current();
  });

  useEffect(() => {
    const rootEl = rootRef.current;
    const canvasEl = canvasRef.current;
    if (!rootEl || !canvasEl) return;
    const root: HTMLDivElement = rootEl;
    const canvas: HTMLCanvasElement = canvasEl;
    const mq =
      typeof window.matchMedia === "function"
        ? window.matchMedia("(prefers-reduced-motion: reduce)")
        : null;
    let reduced = !!(mq && mq.matches);
    const onMq = () => {
      reduced = !!(mq && mq.matches);
      wake();
    };
    mq?.addEventListener?.("change", onMq);

    let gl: WebGL2RenderingContext | null = null;
    let glintProg: WebGLProgram | null = null;
    let dustProg: WebGLProgram | null = null;
    let downProg: WebGLProgram | null = null;
    let blurProg: WebGLProgram | null = null;
    let compProg: WebGLProgram | null = null;
    let fieldProg: WebGLProgram | null = null;
    let uGlint: Uniforms | null = null;
    let uDust: Uniforms | null = null;
    let uDown: Uniforms | null = null;
    let uBlur: Uniforms | null = null;
    let uComp: Uniforms | null = null;
    let uField: Uniforms | null = null;
    let quadVao: WebGLVertexArrayObject | null = null;
    let emptyVao: WebGLVertexArrayObject | null = null;
    let envTex: WebGLTexture | null = null;
    let fibTex: WebGLTexture | null = null;
    let bedTex: WebGLTexture | null = null;
    let fibKey = "";
    let scene: Target | null = null;
    const q4: (Target | null)[] = [null, null];
    const q8: (Target | null)[] = [null, null];
    let floatOK = false;
    let lost = false;
    let timerExt: { TIME_ELAPSED_EXT: number; GPU_DISJOINT_EXT: number } | null = null;
    const queries: { q: WebGLQuery; level: number }[] = [];

    let packedOK = true;
    const makeTarget = (w: number, h: number, float: boolean): Target | null => {
      if (!gl) return null;
      const tex = gl.createTexture();
      const fbo = gl.createFramebuffer();
      if (!tex || !fbo) return null;
      gl.bindTexture(gl.TEXTURE_2D, tex);
      if (float && packedOK) {
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.R11F_G11F_B10F, w, h, 0, gl.RGB, gl.HALF_FLOAT, null);
      } else {
        gl.texImage2D(
          gl.TEXTURE_2D,
          0,
          float ? gl.RGBA16F : gl.RGBA8,
          w,
          h,
          0,
          gl.RGBA,
          float ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE,
          null
        );
      }
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
      const ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      if (!ok) {
        gl.deleteTexture(tex);
        gl.deleteFramebuffer(fbo);
        if (float && packedOK) {
          packedOK = false;
          return makeTarget(w, h, float);
        }
        return null;
      }
      return { tex, fbo, w, h };
    };

    const dropTarget = (t: Target | null) => {
      if (!t || !gl) return;
      gl.deleteTexture(t.tex);
      gl.deleteFramebuffer(t.fbo);
    };

    const initGL = (): boolean => {
      gl = canvas.getContext("webgl2", {
        alpha: true,
        antialias: false,
        depth: false,
        stencil: false,
        premultipliedAlpha: true,
        preserveDrawingBuffer: false,
        powerPreference: "low-power",
      });
      if (!gl) return false;
      try {
        glintProg = compile(gl, GLINT_VS, GLINT_FS);
        dustProg = compile(gl, DUST_VS, DUST_FS);
        downProg = compile(gl, QUAD_VS, DOWN_FS);
        blurProg = compile(gl, QUAD_VS, BLUR_FS);
        compProg = compile(gl, QUAD_VS, COMP_FS);
        fieldProg = compile(gl, QUAD_VS, FIELD_FS);
      } catch (e) {
        if (!gl.isContextLost()) console.error("LumenCinch:", e);
        gl = null;
        return false;
      }
      uGlint = new Uniforms(gl, glintProg);
      uDust = new Uniforms(gl, dustProg);
      uDown = new Uniforms(gl, downProg);
      uBlur = new Uniforms(gl, blurProg);
      uComp = new Uniforms(gl, compProg);
      uField = new Uniforms(gl, fieldProg);
      floatOK =
        !!gl.getExtension("EXT_color_buffer_float") ||
        !!gl.getExtension("EXT_color_buffer_half_float");
      gl.getExtension("OES_texture_float_linear");
      timerExt = gl.getExtension("EXT_disjoint_timer_query_webgl2") as typeof timerExt;
      const quad = gl.createBuffer();
      quadVao = gl.createVertexArray();
      gl.bindVertexArray(quadVao);
      gl.bindBuffer(gl.ARRAY_BUFFER, quad);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      emptyVao = gl.createVertexArray();
      gl.bindVertexArray(null);

      envTex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, envTex);
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, ENV_U, ENV_Y, 0, gl.RED, gl.UNSIGNED_BYTE, envData());
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      fibTex = gl.createTexture();
      bedTex = gl.createTexture();
      for (const t of [fibTex, bedTex]) {
        gl.bindTexture(gl.TEXTURE_2D, t);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
      }
      fibKey = "";
      packedOK = true;
      scene = null;
      q4[0] = q4[1] = q8[0] = q8[1] = null;
      queries.length = 0;
      for (const [u, prog] of [
        [uGlint, glintProg],
        [uDust, dustProg],
        [uField, fieldProg],
      ] as [Uniforms, WebGLProgram][]) {
        gl.useProgram(prog);
        u.v4("uFc", FLOW_COEF);
      }
      return true;
    };

    let W = 0;
    let H = 0;
    let shown = 1;
    let quality = 0;
    let bufW = 0;
    let bufH = 0;
    let pxPerCss = 1;
    const measureShown = (): boolean => {
      if (W <= 0) return false;
      const r = root.getBoundingClientRect();
      const s = Math.min(2, Math.max(1, r.width / W));
      if (Math.abs(s - shown) / shown > 0.05) {
        shown = s;
        return true;
      }
      return false;
    };

    let resizePending = true;
    const applyResize = () => {
      resizePending = false;
      if (!gl || W <= 0 || H <= 0) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      let k = dpr * shown * QUALITY_LEVELS[quality];
      const px = W * H * k * k;
      if (px > MAX_PIXELS) k *= Math.sqrt(MAX_PIXELS / px);
      const bw = Math.max(1, Math.round(W * k));
      const bh = Math.max(1, Math.round(H * k));
      pxPerCss = bw / W;
      if (bw === bufW && bh === bufH && scene) return;
      bufW = bw;
      bufH = bh;
      canvas.width = bw;
      canvas.height = bh;
      for (const t of [scene, q4[0], q4[1], q8[0], q8[1]]) dropTarget(t);
      scene = makeTarget(bw, bh, floatOK);
      if (!scene && floatOK) {
        floatOK = false;
        scene = makeTarget(bw, bh, false);
      }
      const w4 = Math.max(1, Math.ceil(bw / 4));
      const h4 = Math.max(1, Math.ceil(bh / 4));
      const w8 = Math.max(1, Math.ceil(bw / 8));
      const h8 = Math.max(1, Math.ceil(bh / 8));
      q4[0] = makeTarget(w4, h4, floatOK);
      q4[1] = makeTarget(w4, h4, floatOK);
      q8[0] = makeTarget(w8, h8, floatOK);
      q8[1] = makeTarget(w8, h8, floatOK);
    };

    let ptrInside = false;
    let ptrClientX = 0;
    let ptrClientY = 0;
    let ptrMoved = false;
    let ptrU = 0.5;
    let ptrV = 0.5;
    let onLight = false;
    let hover = 0;
    let hoverVel = 0;
    let hoverTarget = 0;
    const onEnter = (e: PointerEvent) => {
      ptrClientX = e.clientX;
      ptrClientY = e.clientY;
      ptrMoved = true;
      ptrInside = true;
      start();
    };
    const onLeave = () => {
      if (!ptrInside) return;
      ptrInside = false;
      start();
    };
    const onUp = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") onLeave();
    };
    const onPageMove = (e: PointerEvent) => {
      if (!ptrInside) return;
      ptrClientX = e.clientX;
      ptrClientY = e.clientY;
      ptrMoved = true;
      start();
    };
    const onPageOut = (e: MouseEvent) => {
      if (!e.relatedTarget) onLeave();
    };
    root.addEventListener("pointermove", onEnter);
    root.addEventListener("pointerenter", onEnter);
    root.addEventListener("pointerleave", onLeave);
    root.addEventListener("pointerdown", onEnter);
    root.addEventListener("pointerup", onUp);
    root.addEventListener("pointercancel", onLeave);
    window.addEventListener("pointermove", onPageMove, { passive: true, capture: true });
    document.addEventListener("mouseout", onPageOut);
    window.addEventListener("blur", onLeave);

    const map: FrameMap = { unit: 1, cx: 0, cy: 0, ca: 1, sa: 0, tilt: 0, persp: 1 };
    const updateMap = (p: LumenCinchProps) => {
      const pl = { ...DEFAULT_PLACEMENT, ...p.placement };
      const S = Math.min(H, W / REF_ASPECT);
      map.unit = S * (num(p.scale, DEFAULTS.scale, 10, 300) / 100);
      map.cx = W / 2 + (num(pl.x, 0, -50, 50) / 100) * W;
      map.cy = H / 2 + (num(pl.y, 0, -50, 50) / 100) * H;
      const ang = (num(pl.angle, 0, -180, 180) * Math.PI) / 180;
      map.ca = Math.cos(ang);
      map.sa = Math.sin(ang);
      map.tilt = (num(pl.tilt, 0, -80, 80) * Math.PI) / 180;
      map.persp = TILT_PERSPECTIVE * Math.max(W, H, 1);
    };
    const shapeTmp: Shape = [0, 0, 0, 0];
    const setFlowUniforms = (u: Uniforms, p: LumenCinchProps, adv: Advanced, ph: number) => {
      const sh = shapeOf(p, adv, ph, shapeTmp);
      u.f4("uShape", sh[0], sh[1], sh[2], sh[3]);
      u.f4("uMap", map.ca, map.sa, map.tilt, map.persp);
      u.f4("uMap2", map.unit, map.cx, map.cy, pxPerCss);
      u.f2("uFrame", W, H);
      u.f4(
        "uDof",
        0.475,
        0.17,
        0.011 * (num(adv.defocus, DEFAULT_ADVANCED.defocus, 0, 300) / 100),
        0.45 * num(adv.streakWidth, DEFAULT_ADVANCED.streakWidth, 1, 20)
      );
      u.i1("uEnv", 7);
    };

    let raf = 0;
    let running = false;
    let visible = true;
    let clock = 0;
    let flowPos = 0;
    let lastTick = -1;
    let due = 0;
    let lastDrawAt = 0;
    let lastRate = 0;
    let dirty = true;
    let lastProps: LumenCinchProps | null = null;
    let lateEma = 1;
    let gpuEma = 0;
    let goodFor = 0;
    let slowFor = 0;
    let banUntil = 0;
    let drawn = 0;
    let painted = false;
    let measuredAt = 0;
    let warm = 0;

    const pass = (t: Target | null, prog: WebGLProgram) => {
      if (!gl || !t) return;
      gl.bindFramebuffer(gl.FRAMEBUFFER, t.fbo);
      gl.viewport(0, 0, t.w, t.h);
      gl.useProgram(prog);
      gl.bindVertexArray(quadVao);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };

    const draw = () => {
      if (resizePending) applyResize();
      if (!gl || lost || !glintProg || !dustProg || !downProg || !blurProg || !compProg || !fieldProg) return;
      if (!uGlint || !uDust || !uDown || !uBlur || !uComp || !uField || !scene) return;
      if (W <= 0 || H <= 0) return;
      const p = propsRef.current;
      const adv: Advanced = { ...DEFAULT_ADVANCED, ...p.advanced };
      updateMap(p);
      const seed = Math.round(num(adv.seed, DEFAULT_ADVANCED.seed, 0, 99));
      const dens = num(p.density, DEFAULTS.density, 10, 200) / 100;
      const lanesBase = num(adv.lanes, DEFAULT_ADVANCED.lanes, 10, 200);
      const NL = Math.max(2, Math.round(lanesBase * dens));

      const nFib = Math.max(6, Math.round(lanesBase * FIBRES_PER_LANE * dens));
      const nBed = Math.max(8, Math.round(lanesBase * BED_PER_LANE * dens));
      const fk = `${nFib}|${nBed}|${seed}`;
      if (fk !== fibKey) {
        fibKey = fk;
        const fib = buildFibres(nFib, nBed, seed);
        gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
        gl.bindTexture(gl.TEXTURE_2D, fibTex);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, FIB_W, FIB_H, 0, gl.RGBA, gl.UNSIGNED_BYTE, fib.bright);
        gl.generateMipmap(gl.TEXTURE_2D);
        gl.bindTexture(gl.TEXTURE_2D, bedTex);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, FIB_W, FIB_H, 0, gl.RED, gl.UNSIGNED_BYTE, fib.bed);
        gl.generateMipmap(gl.TEXTURE_2D);
      }

      let q: WebGLQuery | null = null;
      if (timerExt && queries.length < 4) {
        q = gl.createQuery();
        if (q) gl.beginQuery(timerExt.TIME_ELAPSED_EXT, q);
      }

      const period = num(adv.breathePeriod, DEFAULT_ADVANCED.breathePeriod, 500, 30000) / 1000;
      const ph = (2 * Math.PI * clock) / period;
      const outScale = floatOK ? 1 : 0.25;
      const fringeK = num(p.fringe, DEFAULTS.fringe, 0, 100) / 100;
      const coreE = asLight(parseColor(adv.coreColor, [1, 0.91, 0.82]));
      const baseE = asLight(parseColor(p.baseColor, [1, 0.54, 0.23]));
      const accE = asLight(parseColor(p.accentColor, [0.37, 0.88, 0.88]));
      const vioE = asLight(parseColor(adv.violetColor, [0.54, 0.42, 1]));
      const midE = asLight(parseColor(adv.midColor, [0.55, 0.42, 0.38]));
      const hazeE = asLight(parseColor(adv.hazeColor, [0.43, 0.25, 0.2]));
      const dustE = asLight(parseColor(adv.dustColor, [0.85, 0.82, 0.78]));

      gl.activeTexture(gl.TEXTURE7);
      gl.bindTexture(gl.TEXTURE_2D, envTex);

      gl.bindFramebuffer(gl.FRAMEBUFFER, scene.fbo);
      gl.viewport(0, 0, scene.w, scene.h);
      gl.useProgram(fieldProg);
      setFlowUniforms(uField, p, adv, ph);
      gl.activeTexture(gl.TEXTURE3);
      gl.bindTexture(gl.TEXTURE_2D, fibTex);
      gl.activeTexture(gl.TEXTURE4);
      gl.bindTexture(gl.TEXTURE_2D, bedTex);
      uField.i1("uFib", 3);
      uField.i1("uBed", 4);
      uField.f2("uBuf", bufW, bufH);
      const fibK = num(adv.fibres, DEFAULT_ADVANCED.fibres, 0, 300) / 100;
      const fibGain = fibK * 34 * Math.pow(110 / nFib, 0.5);
      const bedGain = fibK * 18 * Math.pow(184 / nBed, 0.5);
      uField.f4("uFibP", flowPos * 0.6, bedGain, fibGain, 1.6 * fringeK);
      uField.f3("uMidE", midE[0], midE[1], midE[2]);
      const atCore = (c: RGB, k: number): RGB => {
        const m = (k * coreE[0]) / Math.max(c[0], c[1], c[2], 1e-3);
        return [c[0] * m, c[1] * m, c[2] * m];
      };
      const kinds: RGB[] = [coreE, atCore(baseE, 0.8), atCore(accE, 1), atCore(vioE, 1)];
      uField.f3("uK0", kinds[0][0], kinds[0][1], kinds[0][2]);
      uField.f3("uK1", kinds[1][0], kinds[1][1], kinds[1][2]);
      uField.f3("uK2", kinds[2][0], kinds[2][1], kinds[2][2]);
      uField.f3("uK3", kinds[3][0], kinds[3][1], kinds[3][2]);
      const cool = (k: RGB): RGB => [
        k[0] * 0.25 + coreE[0] * 0.75,
        k[1] * 0.25 + coreE[1] * 0.75,
        k[2] * 0.25 + coreE[2] * 0.75,
      ];
      const k2s = cool(kinds[2]);
      const k3s = cool(kinds[3]);
      uField.f3("uK2s", k2s[0], k2s[1], k2s[2]);
      uField.f3("uK3s", k3s[0], k3s[1], k3s[2]);
      const hazeAmt = (num(adv.haze, DEFAULT_ADVANCED.haze, 0, 200) / 100) * 1.35;
      const nrm = (c: RGB): RGB => {
        const m = Math.max(c[0], c[1], c[2], 1e-3);
        return [c[0] / m, c[1] / m, c[2] / m];
      };
      const hazeN = nrm(hazeE);
      uField.f4("uHazeN", hazeN[0], hazeN[1], hazeN[2], Math.max(hazeE[0], hazeE[1], hazeE[2]) * hazeAmt);
      const coreN = nrm(coreE);
      const baseN = nrm(baseE);
      uField.f3("uCoreN", coreN[0], coreN[1], coreN[2]);
      uField.f3("uBaseN", baseN[0], baseN[1], baseN[2]);
      uField.f2("uField", 0.94 + 0.06 * Math.sin(ph), outScale);
      gl.bindVertexArray(quadVao);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE);
      gl.bindVertexArray(emptyVao);

      const cell = Math.max(0.03, num(adv.streakLength, DEFAULT_ADVANCED.streakLength, 5, 60) / 100) * 1.4;
      const NS = Math.max(1, Math.min(64, Math.ceil(RANGE_LEN / cell)));
      gl.useProgram(glintProg);
      setFlowUniforms(uGlint, p, adv, ph);
      uGlint.f4("uGl", NL, NS, RANGE_LEN / NS, RANGE_Y0);
      uGlint.f4("uGl2", RANGE_LEN, flowPos, num(adv.occupancy, DEFAULT_ADVANCED.occupancy, 5, 100) / 100, seed);
      uGlint.f4(
        "uGl3",
        0.45 * num(adv.streakWidth, DEFAULT_ADVANCED.streakWidth, 1, 20),
        3.2 * Math.pow(46 / NL, 0.5),
        num(adv.cyanShare, DEFAULT_ADVANCED.cyanShare, 0, 100) / 100,
        num(adv.violetShare, DEFAULT_ADVANCED.violetShare, 0, 100) / 100
      );
      uGlint.f4("uGl4", num(adv.flicker, DEFAULT_ADVANCED.flicker, 0, 100) / 100, clock, 0.45 * fringeK, 0.6 * fringeK);
      const toCore = (c: RGB, k: number): RGB => {
        const m = (k * coreE[0]) / Math.max(c[0], c[1], c[2], 1e-3);
        return [c[0] * m, c[1] * m, c[2] * m];
      };
      const gBase = toCore(baseE, 0.8);
      const gAcc = toCore(accE, 1);
      const gVio = toCore(vioE, 1);
      uGlint.f3("uCoreE", coreE[0], coreE[1], coreE[2]);
      uGlint.f3("uBaseE", gBase[0], gBase[1], gBase[2]);
      uGlint.f3("uAccE", gAcc[0], gAcc[1], gAcc[2]);
      uGlint.f3("uVioE", gVio[0], gVio[1], gVio[2]);
      uGlint.f1("uOut", outScale);
      gl.drawArraysInstanced(gl.TRIANGLES, 0, GLINT_SEG * 6, NL * NS);

      const dustAmt = num(adv.dust, DEFAULT_ADVANCED.dust, 0, 200) / 50;
      if (dustAmt > 0) {
        const zoom = Math.min(3, Math.max(0.03, (map.unit / REF_H) ** 2));
        const nDust = Math.round(DUST_PER_UNIT * RANGE_LEN * Math.min(2, dustAmt) * zoom);
        gl.useProgram(dustProg);
        setFlowUniforms(uDust, p, adv, ph);
        uDust.f4("uDu", RANGE_LEN, flowPos, Math.max(1, 0.75 * pxPerCss), 1.1 * Math.max(1, dustAmt / 2));
        uDust.f4("uDu2", seed, clock, RANGE_Y0, 0.06);
        uDust.f3("uDustE", dustE[0], dustE[1], dustE[2]);
        uDust.f1("uOut", outScale);
        gl.drawArrays(gl.POINTS, 0, nDust);
      }
      gl.disable(gl.BLEND);

      const bloomAmt = num(adv.bloom, DEFAULT_ADVANCED.bloom, 0, 200) / 100;
      if (bloomAmt > 0 && q4[0] && q4[1] && q8[0] && q8[1]) {
        gl.activeTexture(gl.TEXTURE0);
        gl.useProgram(downProg);
        uDown.i1("uSrc", 0);
        gl.bindTexture(gl.TEXTURE_2D, scene.tex);
        uDown.f2("uSrcPx", 1 / scene.w, 1 / scene.h);
        uDown.f2("uDstRes", q4[0].w, q4[0].h);
        pass(q4[0], downProg);
        gl.bindTexture(gl.TEXTURE_2D, q4[0].tex);
        uDown.f2("uSrcPx", 1 / q4[0].w, 1 / q4[0].h);
        uDown.f2("uDstRes", q8[0].w, q8[0].h);
        pass(q8[0], downProg);
        gl.useProgram(blurProg);
        uBlur.i1("uSrc", 0);
        for (const [pair, sx, sy] of [
          [q4, 1 / q4[0].w, 1 / q4[0].h],
          [q8, 1 / q8[0].w, 1 / q8[0].h],
        ] as [(Target | null)[], number, number][]) {
          const a = pair[0];
          const b = pair[1];
          if (!a || !b) continue;
          uBlur.f2("uDstRes", a.w, a.h);
          gl.bindTexture(gl.TEXTURE_2D, a.tex);
          uBlur.f2("uStep", sx, 0);
          pass(b, blurProg);
          gl.bindTexture(gl.TEXTURE_2D, b.tex);
          uBlur.f2("uStep", 0, sy);
          pass(a, blurProg);
        }
      }

      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, bufW, bufH);
      gl.useProgram(compProg);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, scene.tex);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, q4[0] ? q4[0].tex : scene.tex);
      gl.activeTexture(gl.TEXTURE2);
      gl.bindTexture(gl.TEXTURE_2D, q8[0] ? q8[0].tex : scene.tex);
      uComp.i1("uScene", 0);
      uComp.i1("uBloomA", 1);
      uComp.i1("uBloomB", 2);
      uComp.f2("uBuf", bufW, bufH);
      uComp.f4(
        "uLook",
        num(adv.exposure, DEFAULT_ADVANCED.exposure, 20, 400) / 140,
        Math.min(0.9, 0.6 * bloomAmt),
        1 / outScale,
        pxPerCss
      );
      const bg = parseColorA(p.background, [0.075, 0.07, 0.07]);
      uComp.f4("uBg", bg.c[0], bg.c[1], bg.c[2], bg.a);
      uComp.f4(
        "uFx",
        (num(adv.grain, DEFAULT_ADVANCED.grain, 0, 100) / 100) * 0.12,
        num(adv.vignette, DEFAULT_ADVANCED.vignette, 0, 100) / 100,
        0.06 * (num(adv.stars, DEFAULT_ADVANCED.stars, 0, 200) / 50),
        clock
      );
      uComp.f3("uDustE", dustE[0], dustE[1], dustE[2]);
      uComp.f1("uSeed", seed);
      gl.bindVertexArray(quadVao);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.bindVertexArray(null);

      if (q && timerExt) {
        gl.endQuery(timerExt.TIME_ELAPSED_EXT);
        queries.push({ q, level: quality });
      }
      drawn++;
      if (!painted) {
        painted = true;
        setGpu(true);
      }
    };

    const pollQueries = () => {
      if (!gl || !timerExt) return;
      const disjoint = gl.getParameter(timerExt.GPU_DISJOINT_EXT);
      while (queries.length) {
        const { q, level } = queries[0];
        if (!gl.getQueryParameter(q, gl.QUERY_RESULT_AVAILABLE)) break;
        const ms = gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6;
        gl.deleteQuery(q);
        queries.shift();
        if (!disjoint && level === quality && warm > 30) {
          gpuEma = gpuEma ? gpuEma * 0.9 + ms * 0.1 : ms;
        }
      }
    };

    const paceOf = (p: LumenCinchProps): number => num(p.speed, DEFAULTS.speed, 0, 100) / 50;
    const rushOf = (adv: Advanced): number =>
      HOVER_RUSH * (num(adv.hover, DEFAULT_ADVANCED.hover, 0, 100) / 100) * hover;

    const wantRate = (p: LumenCinchProps): number => {
      const adv = { ...DEFAULT_ADVANCED, ...p.advanced };
      const spd = paceOf(p) * (1 + rushOf(adv));
      if (reduced || spd <= 0) return 0;
      if (hover !== hoverTarget) return 60;
      const flowPx =
        FLOW_RATE * (num(adv.flowSpeed, DEFAULT_ADVANCED.flowSpeed, 0, 200) / 100) * spd * map.unit;
      return flowPx > SMOOTH_FLOW_PX ? 60 : 30;
    };

    const tick = (now: number) => {
      raf = 0;
      if (!running) return;
      const dt = lastTick < 0 ? 1 / 60 : Math.min(0.1, (now - lastTick) / 1000);
      lastTick = now;
      const p = propsRef.current;
      const adv = { ...DEFAULT_ADVANCED, ...p.advanced };
      const spd = paceOf(p);
      const rush = rushOf(adv);
      if (!reduced) {
        clock = (clock + dt * spd * (1 + CLOCK_RUSH * rush)) % 36000;
        flowPos =
          (flowPos +
            dt * spd * (1 + rush) * FLOW_RATE * (num(adv.flowSpeed, DEFAULT_ADVANCED.flowSpeed, 0, 200) / 100)) %
          3600;
      }

      if (ptrMoved) {
        ptrMoved = false;
        const r = root.getBoundingClientRect();
        if (
          r.width <= 0 ||
          r.height <= 0 ||
          ptrClientX < r.left ||
          ptrClientX >= r.right ||
          ptrClientY < r.top ||
          ptrClientY >= r.bottom
        ) {
          ptrInside = false;
        } else {
          ptrU = (ptrClientX - r.left) / r.width;
          ptrV = (ptrClientY - r.top) / r.height;
        }
      }
      updateMap(p);
      onLight = false;
      if (ptrInside && !reduced && W > 0 && H > 0) {
        const sh = shapeOf(
          p,
          adv,
          (2 * Math.PI * clock) / (num(adv.breathePeriod, DEFAULT_ADVANCED.breathePeriod, 500, 30000) / 1000),
          shapeTmp
        );
        const [wx, wy] = frameToWorld(map, ptrU * W, ptrV * H);
        const env = envData();
        const R = LIGHT_REACH;
        const e = Math.max(
          lightAt(env, sh, wx, wy),
          lightAt(env, sh, wx - R, wy),
          lightAt(env, sh, wx + R, wy),
          lightAt(env, sh, wx, wy - R),
          lightAt(env, sh, wx, wy + R)
        );
        onLight = e > (hoverTarget > 0 ? LIGHT_OFF : LIGHT_ON);
      }
      hoverTarget = onLight ? 1 : 0;
      const wh = 4.74 / (hoverTarget > hover ? HOVER_IN : HOVER_OUT);
      const steps = Math.ceil(dt * 240);
      const h = steps > 0 ? dt / steps : 0;
      for (let i = 0; i < steps; i++) {
        hoverVel += (wh * wh * (hoverTarget - hover) - 2 * wh * hoverVel) * h;
        hover += hoverVel * h;
      }
      if (hover > 1) {
        hover = 1;
        hoverVel = Math.min(hoverVel, 0);
      } else if (hover < 0) {
        hover = 0;
        hoverVel = Math.max(hoverVel, 0);
      }
      if (Math.abs(hoverTarget - hover) < 0.001 && Math.abs(hoverVel) < 0.01) {
        hover = hoverTarget;
        hoverVel = 0;
      }

      if (!sameProps(p, lastProps)) {
        lastProps = p;
        dirty = true;
      }
      const rate = wantRate(p);
      const period = rate > 0 ? 1000 / rate : 0;
      if (rate > 0 && due > now + period) due = now + period;
      let doDraw = dirty;
      if (!doDraw && rate > 0 && now >= due - 3) doDraw = true;
      if (rate === 0 && lastRate > 0) doDraw = true;
      lastRate = rate;
      if (doDraw) {
        if (rate > 0) {
          due += period;
          if (due < now - period) due = now + period;
        }
        pollQueries();
        adaptQuality(now, period, lastDrawAt > 0 ? (now - lastDrawAt) / 1000 : 0);
        lastDrawAt = now;
        draw();
        dirty = false;
        warm++;
      }
      if (drawn - measuredAt >= 30) {
        measuredAt = drawn;
        if (measureShown()) resizePending = true;
      }
      if (rate > 0 || dirty) raf = requestAnimationFrame(tick);
      else {
        running = false;
        lastTick = -1;
        lastDrawAt = 0;
      }
    };

    const adaptQuality = (now: number, period: number, dt: number) => {
      if (period <= 0 || warm < 30 || dt <= 0 || dt > 0.25) return;
      const late = (dt * 1000) / period;
      lateEma = lateEma * 0.9 + late * 0.1;
      const gpuShare = timerExt ? gpuEma / period : late;
      if (lateEma > 1.3 && gpuShare > 0.6) {
        slowFor += dt;
        goodFor = 0;
      } else {
        slowFor = 0;
        goodFor += dt;
      }
      if (slowFor > 0.5 && quality < QUALITY_LEVELS.length - 1) {
        quality++;
        slowFor = goodFor = 0;
        banUntil = now + 4000;
        gpuEma = 0;
        resizePending = true;
      } else if (
        goodFor > 4 &&
        quality > 0 &&
        now > banUntil &&
        hover === hoverTarget &&
        (!timerExt || gpuEma < period * 0.45)
      ) {
        quality--;
        goodFor = 0;
        gpuEma = 0;
        banUntil = now + 8000;
        resizePending = true;
      }
    };

    const start = () => {
      if (running || !visible || lost || !gl) return;
      running = true;
      lastTick = -1;
      due = 0;
      raf = requestAnimationFrame(tick);
    };
    const wake = () => {
      dirty = true;
      if (running || !visible || lost || !gl) return;
      running = true;
      lastTick = -1;
      due = 0;
      raf = requestAnimationFrame(tick);
    };
    wakeRef.current = () => {
      if (!sameProps(propsRef.current, lastProps)) wake();
    };

    const ro = new ResizeObserver((entries) => {
      const cr = entries[entries.length - 1].contentRect;
      W = cr.width;
      H = cr.height;
      measureShown();
      resizePending = true;
      draw();
      wake();
    });
    ro.observe(root);
    const io =
      typeof IntersectionObserver === "function"
        ? new IntersectionObserver((entries) => {
            visible = entries[entries.length - 1].isIntersecting && document.visibilityState !== "hidden";
            if (visible) wake();
          })
        : null;
    io?.observe(root);
    const onVis = () => {
      visible = document.visibilityState !== "hidden";
      if (visible) wake();
    };
    document.addEventListener("visibilitychange", onVis);

    const onLost = (e: Event) => {
      e.preventDefault();
      lost = true;
      painted = false;
      setGpu(false);
      running = false;
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
    };
    const onRestored = () => {
      lost = false;
      if (initGL()) {
        bufW = bufH = 0;
        resizePending = true;
        wake();
      }
    };
    canvas.addEventListener("webglcontextlost", onLost);
    canvas.addEventListener("webglcontextrestored", onRestored);

    if (initGL()) {
      const r = root.getBoundingClientRect();
      W = root.clientWidth || r.width;
      H = root.clientHeight || r.height;
      measureShown();
      resizePending = true;
      wake();
    }

    return () => {
      running = false;
      if (raf) cancelAnimationFrame(raf);
      wakeRef.current = () => {};
      ro.disconnect();
      io?.disconnect();
      mq?.removeEventListener?.("change", onMq);
      document.removeEventListener("visibilitychange", onVis);
      root.removeEventListener("pointermove", onEnter);
      root.removeEventListener("pointerenter", onEnter);
      root.removeEventListener("pointerleave", onLeave);
      root.removeEventListener("pointerdown", onEnter);
      root.removeEventListener("pointerup", onUp);
      root.removeEventListener("pointercancel", onLeave);
      window.removeEventListener("pointermove", onPageMove, { capture: true });
      document.removeEventListener("mouseout", onPageOut);
      window.removeEventListener("blur", onLeave);
      canvas.removeEventListener("webglcontextlost", onLost);
      canvas.removeEventListener("webglcontextrestored", onRestored);
      if (gl) {
        for (const t of [scene, q4[0], q4[1], q8[0], q8[1]]) dropTarget(t);
        for (const pr of [glintProg, dustProg, downProg, blurProg, compProg, fieldProg]) {
          if (pr) gl.deleteProgram(pr);
        }
        if (envTex) gl.deleteTexture(envTex);
        if (fibTex) gl.deleteTexture(fibTex);
        if (bedTex) gl.deleteTexture(bedTex);
      }
    };
  }, []);

  return (
    <div
      ref={rootRef}
      style={{
        position: "relative",
        width: "100%",
        height: "100%",
        aspectRatio: `${REF_W} / ${REF_H}`,
        ...style,
        overflow: "hidden",
        background: gpu ? undefined : background,
        touchAction: "pan-y",
      }}
    >
      <canvas
        ref={canvasRef}
        style={{
          position: "absolute",
          inset: 0,
          width: "100%",
          height: "100%",
          display: "block",
          pointerEvents: "none",
        }}
      />
    </div>
  );
}

// ── Interactive Wordmark Canvas ─────────────────────────────────────────────
const WORD = "UI HUB";
const FONT_FAMILY = `"Inter", "InterVariable", system-ui, sans-serif`;

type Pt = { x: number; y: number; top: boolean; g: string; ox: number; oy: number; rv: number };

function Wordmark({ text = WORD }: { text?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const x = c.getContext("2d");
    if (!x) return;
    const footer = c.closest(".vfoot");
    const glyphs = "+*=#%-:.";
    const stray = "01[]{}<>?=@*.|";
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const SPLIT = 0.52,
      BLEND = 0.36,
      FADE_END = 0.72,
      INTRO_MS = 2600;
    let W = 0,
      H = 0,
      cell = 6,
      dpr = 1;
    let pts: Pt[] = [];
    let dust: { x: number; y: number; g: string; p: number }[] = [];
    let sparks: { x: number; y: number; vx: number; vy: number; g: string; life: number }[] = [];
    let solid: HTMLCanvasElement | null = null,
      work: HTMLCanvasElement | null = null,
      wx: CanvasRenderingContext2D | null = null;
    const ptr = { x: -9999, y: -9999, sx: -9999, sy: -9999, on: false, h: 0, lx: 0, ly: 0 };
    let introTriggered = reduce;
    let introStart: number | null = reduce ? -1e9 : null;
    let raf = 0,
      running = false,
      active = true,
      disposed = false,
      built = false,
      lowQ = false;

    const font = (s: number) => `600 ${s}px ${FONT_FAMILY}`;

    function build() {
      dpr = Math.min(devicePixelRatio || 1, lowQ ? 1 : 2);
      const r = c!.getBoundingClientRect();
      const nw = Math.round(r.width),
        nh = Math.round(r.height);
      if (nw < 2 || nh < 2) return;
      W = nw;
      H = nh;
      const bw = Math.max(1, Math.round(W * dpr));
      const bh = Math.max(1, Math.round(H * dpr));
      c!.width = bw;
      c!.height = bh;
      x!.setTransform(dpr, 0, 0, dpr, 0, 0);
      cell = Math.max(5, Math.round(W / 170));
      let fs = H * 1.5;
      const m = document.createElement("canvas").getContext("2d")!;
      m.font = font(fs);
      const measured = m.measureText(text).width;
      if (measured > 0) fs *= Math.min(1, (W * 0.96) / measured);
      m.font = font(fs);
      const tw = m.measureText(text).width;
      const asc = m.measureText(text[0] || "U").actualBoundingBoxAscent || fs * 0.72;
      const base = Math.min(H * 0.9, Math.max(asc + H * 0.12, (H + asc) * 0.54));
      const left = Math.max(0, (W - tw) * 0.5);
      const o = document.createElement("canvas"),
        ox = o.getContext("2d")!;
      o.width = W;
      o.height = H;
      ox.font = font(fs);
      ox.textBaseline = "alphabetic";
      ox.fillStyle = "#fff";
      ox.fillText(text, left, base);
      const d = ox.getImageData(0, 0, W, H).data;
      pts = [];
      for (let y = 0; y < H; y += cell) {
        for (let xx = 0; xx < W; xx += cell * 0.62) {
          const px = Math.min(W - 1, xx | 0);
          const py = Math.min(H - 1, y | 0);
          const a = d[(py * W + px) * 4 + 3];
          if (a > 110) {
            pts.push({
              x: xx,
              y,
              top: y + cell * 0.5 < H * BLEND,
              g: glyphs[(Math.random() * glyphs.length) | 0],
              ox: 0,
              oy: 0,
              rv: (xx / W) * 0.55 + Math.random() * 0.2,
            });
          }
        }
      }
      solid = document.createElement("canvas");
      solid.width = bw;
      solid.height = bh;
      const sx = solid.getContext("2d")!;
      sx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const gr = sx.createLinearGradient(0, H * 0.1, 0, H * FADE_END);
      gr.addColorStop(0, "#F7F3EB");
      gr.addColorStop(0.35, "#EADBB9");
      gr.addColorStop(0.5, "rgba(226,114,147,.78)");
      gr.addColorStop(0.65, "rgba(186,215,151,.42)");
      gr.addColorStop(0.8, "rgba(122,30,58,.18)");
      gr.addColorStop(0.92, "rgba(103,6,38,.05)");
      gr.addColorStop(1, "rgba(103,6,38,0)");
      sx.font = font(fs);
      sx.textBaseline = "alphabetic";
      sx.fillStyle = gr;
      sx.fillText(text, left, base);
      sx.globalCompositeOperation = "destination-in";
      sx.fillStyle = "#000";
      sx.fillRect(0, 0, W, H * FADE_END);
      work = document.createElement("canvas");
      work.width = bw;
      work.height = bh;
      wx = work.getContext("2d")!;
      wx.setTransform(dpr, 0, 0, dpr, 0, 0);
      dust = Array.from({ length: Math.round(W / 40) }, () => ({
        x: W * (0.3 + Math.random() * 0.35),
        y: H * (0.05 + Math.random() * 0.5),
        g: stray[(Math.random() * stray.length) | 0],
        p: Math.random() * Math.PI * 2,
      }));
      sparks = [];
      built = true;
    }

    const ease = (v: number) => 1 - Math.pow(1 - v, 3);

    function frame(t: number) {
      raf = 0;
      if (disposed) return;
      if (!built || !solid || !work || !wx) {
        build();
        if (!built || !solid || !work || !wx) {
          if (!reduce && running) raf = requestAnimationFrame(frame);
          return;
        }
      }
      if (introTriggered && introStart === null) {
        introStart = t;
      }
      const ip = introStart === null ? 0 : Math.min(1, Math.max(0, (t - introStart) / INTRO_MS));
      const wp = ease(Math.min(1, Math.max(0, (ip - 0.3) / 0.7)));
      const front = -W * 0.15 + wp * W * 1.35,
        soft = W * 0.12;

      ptr.sx += (ptr.x - ptr.sx) * 0.22;
      ptr.sy += (ptr.y - ptr.sy) * 0.22;
      ptr.h += ((ptr.on && ip >= 1 ? 1 : 0) - ptr.h) * 0.08;
      const R = Math.max(90, W * 0.14) * (0.4 + 0.6 * ptr.h);
      const hov = ptr.h > 0.01;

      x!.clearRect(0, 0, W, H);

      if (ip > 0) {
        if (hov || wp < 1) {
          wx.save();
          wx.setTransform(1, 0, 0, 1, 0, 0);
          wx.clearRect(0, 0, work.width, work.height);
          wx.drawImage(solid, 0, 0);
          wx.restore();
          if (wp < 1) {
            wx.globalCompositeOperation = "destination-in";
            const wipe = wx.createLinearGradient(front - soft, 0, front, 0);
            wipe.addColorStop(0, "rgba(0,0,0,1)");
            wipe.addColorStop(1, "rgba(0,0,0,0)");
            wx.fillStyle = wipe;
            wx.fillRect(0, 0, W, H);
          }
          if (hov) {
            wx.globalCompositeOperation = "destination-out";
            const hole = wx.createRadialGradient(ptr.sx, ptr.sy, 0, ptr.sx, ptr.sy, R);
            for (let i = 0; i <= 12; i++) {
              const s = i / 12,
                f = 1 - s,
                e = f * f * (3 - 2 * f);
              hole.addColorStop(s, `rgba(0,0,0,${(ptr.h * 0.95 * e).toFixed(3)})`);
            }
            wx.fillStyle = hole;
            wx.fillRect(0, 0, W, H);
          }
          wx.globalCompositeOperation = "source-over";
          x!.drawImage(work, 0, 0, W, H);
        } else {
          x!.drawImage(solid, 0, 0, W, H);
        }
      }

      x!.font = `${cell * 1.05}px ${FONT_FAMILY}`;
      const sweep = ((t / 5300) % 1) * (W * 1.6) - W * 0.3;
      for (const p of pts) {
        const age = ip - p.rv;
        if (age <= 0) continue;
        const arrive = Math.min(1, age / 0.12);
        const fresh = 1 - arrive;

        let near = 0;
        if (hov) {
          const dx = p.x - ptr.sx,
            dy = p.y - ptr.sy,
            dd = Math.hypot(dx, dy);
          const f = Math.max(0, 1 - dd / R);
          near = f * f * (3 - 2 * f) * ptr.h;
          const push = near * near * cell * 1.6,
            k = dd || 1;
          p.ox += ((dx / k) * push - p.ox) * 0.2;
          p.oy += ((dy / k) * push - p.oy) * 0.2;
        } else {
          p.ox *= 0.85;
          p.oy *= 0.85;
        }

        if (p.top) {
          const edge = wp < 1 ? Math.max(0, 1 - Math.abs(p.x - (front - soft * 0.3)) / soft) : 0;
          const show = Math.max(near, edge * 0.9, fresh * 0.8);
          if (show <= 0.02) continue;
          if (Math.random() < 0.12 * show + fresh * 0.5) p.g = glyphs[(Math.random() * glyphs.length) | 0];
          x!.fillStyle = `rgba(${Math.round(235 + show * 20)},${Math.round(205 + show * 38)},${Math.round(195 + show * 40)},${Math.min(1, show * 1.2)})`;
          x!.fillText(p.g, p.x + p.ox, p.y + cell + p.oy);
          continue;
        }
        const lit = Math.max(0, 1 - Math.abs(p.x - sweep) / (W * 0.16)) * (ip >= 1 ? 1 : 0);
        const depth = Math.max(0, (p.y / H - SPLIT) / (1 - SPLIT));
        const r0 = Math.min(1, Math.max(0, (p.y / H - BLEND) / (FADE_END - BLEND)));
        const ramp = r0 * r0 * (3 - 2 * r0);
        const glow = Math.max(lit * 0.6, near, fresh);
        const a = Math.min(
          1,
          ((0.85 - depth * 0.6 + lit * 0.25) * ramp + near * 0.6 + fresh * 0.6) * arrive + fresh * 0.4
        );
        x!.fillStyle = `rgba(${Math.round(205 + glow * 50)},${Math.round(92 + glow * 142)},${Math.round(124 + glow * 90)},${a})`;
        if ((lit > 0.4 && Math.random() < 0.04) || Math.random() < 0.1 * near + fresh * 0.6) {
          p.g = glyphs[(Math.random() * glyphs.length) | 0];
        }
        x!.fillText(p.g, p.x + p.ox, p.y + cell + p.oy);
      }

      if (ip > 0) {
        const bx = W * (0.5 + 0.05 * Math.sin(t / 4200)),
          bw = W * 0.26;
        const bi = Math.min(1, ip * 1.4);
        x!.save();
        x!.globalCompositeOperation = "source-atop";
        const tint = x!.createRadialGradient(bx, -H * 0.15, 0, bx, -H * 0.15, bw * 1.6);
        tint.addColorStop(0, `rgba(247,243,235,${0.52 * bi})`);
        tint.addColorStop(0.45, `rgba(226,114,147,${0.32 * bi})`);
        tint.addColorStop(1, "rgba(103,6,38,0)");
        x!.fillStyle = tint;
        x!.fillRect(0, 0, W, H);
        x!.restore();
      }

      const da = Math.min(1, Math.max(0, (ip - 0.5) / 0.5));
      if (da > 0) {
        x!.font = `${Math.max(9, cell * 1.3)}px ${FONT_FAMILY}`;
        for (const s of dust) {
          const a = (0.15 + 0.3 * (0.5 + 0.5 * Math.sin(t / 900 + s.p))) * da;
          x!.fillStyle = `rgba(234,219,185,${a})`;
          x!.fillText(s.g, s.x, s.y);
        }
      }
      for (let i = sparks.length - 1; i >= 0; i--) {
        const s = sparks[i];
        s.x += s.vx;
        s.y += s.vy;
        s.vy -= 0.02;
        s.life -= 0.018;
        if (s.life <= 0) {
          sparks.splice(i, 1);
          continue;
        }
        x!.fillStyle = `rgba(226,114,147,${s.life * 0.72})`;
        x!.fillText(s.g, s.x, s.y);
      }

      if (!reduce && running) raf = requestAnimationFrame(frame);
    }

    const play = () => {
      if (disposed) return;
      running = true;
      if (!raf) raf = requestAnimationFrame(frame);
    };
    const pause = () => {
      running = false;
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
    };

    function move(e: PointerEvent) {
      const r = c!.getBoundingClientRect();
      const px = e.clientX - r.left,
        py = e.clientY - r.top;
      const inside = px >= 0 && py >= -r.height * 0.15 && px <= r.width && py <= r.height;
      if (inside && !ptr.on) {
        ptr.sx = px;
        ptr.sy = py;
      }
      ptr.on = inside;
      ptr.x = px;
      ptr.y = py;
      if (inside) {
        const sp = Math.hypot(px - ptr.lx, py - ptr.ly);
        if (sp > 3 && sparks.length < 60 && Math.random() < 0.6) {
          const ang = Math.random() * Math.PI * 2,
            d = Math.random() * W * 0.06;
          sparks.push({
            x: px + Math.cos(ang) * d,
            y: py + Math.sin(ang) * d,
            vx: (Math.random() - 0.5) * 0.6,
            vy: (Math.random() - 0.5) * 0.6,
            g: stray[(Math.random() * stray.length) | 0],
            life: 1,
          });
        }
      }
      ptr.lx = px;
      ptr.ly = py;
    }
    const leave = () => {
      ptr.on = false;
    };

    function startIntro() {
      if (introTriggered) return;
      introTriggered = true;
      footer?.classList.add("in");
    }

    if (footer && !reduce) footer.classList.add("intro");

    let io: IntersectionObserver | null = null;
    let ro: ResizeObserver | null = null;
    let stopGate: (() => void) | undefined;
    let to: ReturnType<typeof setTimeout> | undefined;
    let introFallback: ReturnType<typeof setTimeout> | undefined;
    const onResize = () => {
      clearTimeout(to);
      to = setTimeout(() => {
        build();
        if (reduce) requestAnimationFrame(frame);
        else if (active && running && !raf) play();
      }, 100);
    };

    build();
    if (reduce) {
      footer?.classList.add("in");
      requestAnimationFrame(frame);
    } else {
      addEventListener("pointermove", move, { passive: true });
      document.addEventListener("pointerleave", leave);
      if ("IntersectionObserver" in window) {
        io = new IntersectionObserver(
          (es) => {
            if (es.some((e) => e.isIntersecting)) {
              startIntro();
              io?.disconnect();
            }
          },
          { threshold: 0.05 }
        );
        io.observe(c);
      } else {
        startIntro();
      }
      introFallback = setTimeout(startIntro, 400);
      const gate = (window as any).originkitMotion;
      if (gate?.watch) {
        stopGate = gate.watch(c, ({ active: a, quality }: { active: boolean; quality?: string }) => {
          active = a;
          const q = quality === "low";
          if (q !== lowQ) {
            lowQ = q;
            build();
          }
          if (active) play();
          else pause();
        });
      } else play();
    }

    if ("ResizeObserver" in window) {
      ro = new ResizeObserver(() => {
        const r = c.getBoundingClientRect();
        if (Math.round(r.width) !== W || Math.round(r.height) !== H) {
          build();
          if (reduce) requestAnimationFrame(frame);
          else if (active && !raf) play();
        }
      });
      ro.observe(c);
    }
    addEventListener("resize", onResize);
    if (document.fonts) {
      document.fonts.ready.then(() => {
        if (disposed) return;
        build();
        if (reduce) requestAnimationFrame(frame);
        else if (active && !raf) play();
      });
    }

    return () => {
      disposed = true;
      pause();
      io?.disconnect();
      ro?.disconnect();
      stopGate?.();
      clearTimeout(to);
      clearTimeout(introFallback);
      removeEventListener("resize", onResize);
      removeEventListener("pointermove", move);
      document.removeEventListener("pointerleave", leave);
      footer?.classList.remove("intro", "in");
    };
  }, [text]);

  return (
    <canvas
      ref={ref}
      style={{
        position: "absolute",
        inset: 0,
        width: "100%",
        height: "100%",
        display: "block",
        zIndex: 1,
      }}
    />
  );
}

// ── Footer Background Wrapper ──────────────────────────────────────────────
function FooterBg() {
  return (
    <div className="vfoot-bg" aria-hidden="true">
      <LumenCinch
        background="#14090D"
        baseColor="#D94162"
        accentColor="#BAD797"
        speed={40}
        scale={130}
        density={200}
        pinch={41}
        fringe={100}
        placement={{ x: 0, y: 0, tilt: 0, angle: -180 }}
        advanced={{
          dust: 88,
          haze: 18,
          lean: 100,
          seed: 22,
          bloom: 65,
          grain: 12,
          lanes: 41,
          stars: 50,
          twist: 2,
          fibres: 175,
          waistY: 50,
          breathe: 6,
          defocus: 100,
          flicker: 30,
          exposure: 88,
          vignette: 28,
          cyanShare: 36,
          flowSpeed: 40,
          occupancy: 54,
          streakWidth: 1,
          violetShare: 62,
          streakLength: 27,
          breathePeriod: 6000,
          coreColor: "#F7F3EB",
          midColor: "#7A1E3A",
          hazeColor: "#4A0A20",
          dustColor: "#EADBB9",
          violetColor: "#E27293",
        }}
        style={{ width: "100%", height: "100%" }}
      />
    </div>
  );
}

export interface FooterLinkItem {
  label: string;
  href: string;
}

export interface FooterColumn {
  label: string;
  links: Array<string | FooterLinkItem>;
}

const DEFAULT_COLS: FooterColumn[] = [
  { label: "Company", links: ["About", "Partners", "Careers", "Contact", "Press"] },
  { label: "Developers", links: ["Documentation", "System status", "Changelog", "API reference", "Guides"] },
  { label: "Resources", links: ["Talk to sales", "Research", "Updates", "Support", "Blog"] },
];

export interface UIHubFooterProps {
  brand?: string;
  brandSlot?: React.ReactNode;
  pitch?: string;
  wordmark?: string;
  copyright?: string;
  guideLabel?: string;
  columns?: FooterColumn[];
  socialLinks?: Array<{ label: string; href: string; external?: boolean; icon?: React.ReactNode }>;
  legalLinks?: Array<{ label: string; href: string }>;
  actionsSlot?: React.ReactNode;
}

function FooterAnchor({ href, children }: { href: string; children: React.ReactNode }) {
  if (href.startsWith("/")) {
    return <Link to={href}>{children}</Link>;
  }
  const external = href.startsWith("http");
  return (
    <a
      href={href}
      target={external ? "_blank" : undefined}
      rel={external ? "noopener noreferrer" : undefined}
    >
      {children}
    </a>
  );
}

export function UIHubFooter({
  brand = "UI HUB",
  brandSlot,
  pitch = "The payments layer for modern finance teams. Route, protect and settle every transaction in real time.",
  wordmark = "UI HUB",
  copyright = "© 2026 UI HUB. All rights reserved.",
  guideLabel = "1.875",
  columns = DEFAULT_COLS,
  socialLinks = [
    { label: "X", href: "https://x.com", external: true },
    { label: "LinkedIn", href: "https://www.linkedin.com", external: true },
    { label: "GitHub", href: "https://github.com", external: true },
  ],
  legalLinks = [
    { label: "Privacy", href: "#faq" },
    { label: "Terms", href: "#faq" },
    { label: "Security", href: "#faq" },
  ],
  actionsSlot,
}: UIHubFooterProps = {}) {
  return (
    <footer className="vfoot" aria-label="Site footer">
      <FooterBg />
      <div className="vfoot-wrap">
        <div className="vfoot-top">
          <div>
            {brandSlot || (
              <Link className="vfoot-brand" to="/" aria-label={`${brand} home`}>
                {brand}
              </Link>
            )}
            <p className="vfoot-pitch">{pitch}</p>
            <div style={{ display: "flex", alignItems: "center", gap: "12px", flexWrap: "wrap" }}>
              {socialLinks.length > 0 && (
                <ul className="vfoot-social">
                  {socialLinks.map((item) => (
                    <li key={item.label}>
                      {item.href.startsWith("/") ? (
                        <Link to={item.href} aria-label={`${brand} ${item.label}`}>
                          <span>{item.label}</span>
                          {item.icon}
                        </Link>
                      ) : (
                        <a
                          href={item.href}
                          target={item.external ? "_blank" : undefined}
                          rel={item.external ? "noopener noreferrer" : undefined}
                          aria-label={`${brand} on ${item.label}`}
                        >
                          <span>{item.label}</span>
                          {item.icon}
                        </a>
                      )}
                    </li>
                  ))}
                </ul>
              )}
              {actionsSlot}
            </div>
          </div>

          <nav className="vfoot-cols" aria-label="Footer">
            {columns.map((col) => (
              <ul key={col.label} aria-label={col.label}>
                <li className="vfoot-col-title">{col.label}</li>
                {col.links.map((item) => {
                  const linkObj =
                    typeof item === "string"
                      ? { label: item, href: "#engine" }
                      : item;
                  return (
                    <li key={linkObj.label}>
                      <FooterAnchor href={linkObj.href}>{linkObj.label}</FooterAnchor>
                    </li>
                  );
                })}
              </ul>
            ))}
          </nav>
        </div>

        <div className="vfoot-stage" aria-hidden="true">
          <Wordmark text={wordmark} />
          <div className="vfoot-guides">
            <div className="h" />
            <span className="tick" style={{ left: 0, top: "6%" }} />
            <span className="tick" style={{ left: "100%", top: "6%" }} />
            <span className="lbl" style={{ left: 4, top: "calc(6% - 18px)" }}>
              {guideLabel}
            </span>
          </div>
        </div>

        <div className="vfoot-bottom">
          <span>{copyright}</span>
          <nav aria-label="Legal">
            {legalLinks.map((l) => (
              <FooterAnchor key={l.label} href={l.href}>
                {l.label}
              </FooterAnchor>
            ))}
          </nav>
        </div>
      </div>
    </footer>
  );
}

export default UIHubFooter;
