"use client";

import { useEffect, useRef } from "react";

export type OrbState = "idle" | "connecting" | "listening" | "speaking";

interface OrbProps {
  state: OrbState;
  /** 0..1 — live output volume when speaking, input volume when listening */
  getLevel: () => number;
  size?: number;
}

interface Particle {
  // position on unit sphere
  x: number;
  y: number;
  z: number;
  // per-particle randomness for shimmer
  phase: number;
  speed: number;
}

const COLORS: Record<OrbState, { core: string; rgb: [number, number, number] }> = {
  idle: { core: "rgba(251, 191, 36, 0.55)", rgb: [251, 191, 36] },
  connecting: { core: "rgba(253, 230, 138, 0.6)", rgb: [253, 230, 138] },
  listening: { core: "rgba(250, 204, 21, 0.7)", rgb: [250, 204, 21] },
  speaking: { core: "rgba(249, 115, 22, 0.85)", rgb: [251, 146, 60] },
};

export default function Orb({ state, getLevel, size = 520 }: OrbProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stateRef = useRef(state);
  stateRef.current = state;
  const getLevelRef = useRef(getLevel);
  getLevelRef.current = getLevel;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = size * dpr;
    canvas.height = size * dpr;
    ctx.scale(dpr, dpr);

    // Fibonacci sphere distribution
    const N = 1100;
    const particles: Particle[] = [];
    const golden = Math.PI * (3 - Math.sqrt(5));
    for (let i = 0; i < N; i++) {
      const y = 1 - (i / (N - 1)) * 2;
      const r = Math.sqrt(1 - y * y);
      const theta = golden * i;
      particles.push({
        x: Math.cos(theta) * r,
        y,
        z: Math.sin(theta) * r,
        phase: Math.random() * Math.PI * 2,
        speed: 0.5 + Math.random(),
      });
    }

    const cx = size / 2;
    const cy = size / 2;
    const baseRadius = size * 0.3;

    let rotY = 0;
    let rotX = 0.35;
    let smooth = 0; // smoothed audio level
    let pulse = 0; // slow idle breathing
    let raf = 0;
    let last = performance.now();

    const render = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      const st = stateRef.current;
      const palette = COLORS[st];

      const target = st === "idle" || st === "connecting" ? 0 : getLevelRef.current();
      // fast attack, slow release — feels alive
      smooth += (target - smooth) * (target > smooth ? 0.4 : 0.08);
      pulse += dt;

      const speedMul = st === "speaking" ? 2.2 : st === "listening" ? 1.2 : 0.6;
      rotY += dt * 0.25 * speedMul;
      rotX = 0.35 + Math.sin(pulse * 0.3) * 0.08;

      const breathe = 1 + Math.sin(pulse * (st === "connecting" ? 4 : 1.4)) * 0.025;
      const audioPush = smooth * 0.45;

      ctx.clearRect(0, 0, size, size);

      // core glow
      const glowR = baseRadius * (0.5 + smooth * 0.5);
      const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, glowR * 1.8);
      grad.addColorStop(0, palette.core);
      grad.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, size, size);

      const sinY = Math.sin(rotY);
      const cosY = Math.cos(rotY);
      const sinX = Math.sin(rotX);
      const cosX = Math.cos(rotX);
      const [cr, cg, cb] = palette.rgb;

      ctx.globalCompositeOperation = "lighter";
      for (const p of particles) {
        // rotate around Y then X
        const x1 = p.x * cosY + p.z * sinY;
        const z1 = -p.x * sinY + p.z * cosY;
        const y1 = p.y * cosX - z1 * sinX;
        const z2 = p.y * sinX + z1 * cosX;

        const shimmer = Math.sin(pulse * p.speed * 2 + p.phase) * 0.03;
        const radius =
          baseRadius * breathe * (1 + shimmer + audioPush * Math.abs(Math.sin(p.phase + pulse * 3)));

        const persp = 1 / (1.6 - z2 * 0.5); // simple perspective
        const px = cx + x1 * radius * persp;
        const py = cy + y1 * radius * persp;

        const depth = (z2 + 1) / 2; // 0 back .. 1 front
        const alpha = 0.12 + depth * 0.55;
        const dotSize = (0.6 + depth * 1.3) * (1 + smooth * 0.8);

        ctx.fillStyle = `rgba(${cr},${cg},${cb},${alpha})`;
        ctx.beginPath();
        ctx.arc(px, py, dotSize, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalCompositeOperation = "source-over";

      raf = requestAnimationFrame(render);
    };

    raf = requestAnimationFrame(render);
    return () => cancelAnimationFrame(raf);
  }, [size]);

  return (
    <canvas
      ref={canvasRef}
      style={{ width: size, height: size }}
      className="pointer-events-none select-none"
      aria-hidden
    />
  );
}
