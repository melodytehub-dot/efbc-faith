"use client";

import { useEffect, useRef, useState, type PointerEvent } from "react";

// Points are stored as fractions of the canvas size, so strokes stay in place when the layout changes.
type Point = { x: number; y: number };

const INK = "#1b1d22";
const LINE_WIDTH = 2.5;

export function SignaturePad({ id, onChange }: { id: string; onChange: (dataUrl: string) => void }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const strokes = useRef<Point[][]>([]);
  const current = useRef<Point[] | null>(null);
  const [hasInk, setHasInk] = useState(false);

  // Paints the white background and every stroke at the canvas's current CSS size.
  function paint() {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const dpr = window.devicePixelRatio || 1;
    const w = canvas.width / dpr;
    const h = canvas.height / dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = INK;
    ctx.fillStyle = INK;
    ctx.lineWidth = LINE_WIDTH;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    for (const stroke of strokes.current) {
      const first = stroke[0];
      if (!first) continue;
      ctx.beginPath();
      ctx.moveTo(first.x * w, first.y * h);
      if (stroke.length === 1) {
        // A single tap leaves a dot.
        ctx.lineTo(first.x * w + 0.1, first.y * h);
      }
      for (const p of stroke.slice(1)) ctx.lineTo(p.x * w, p.y * h);
      ctx.stroke();
    }
  }

  // Match the canvas resolution to its displayed size, keeping strokes when the width changes.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const resize = () => {
      const dpr = window.devicePixelRatio || 1;
      const width = canvas.clientWidth;
      const height = canvas.clientHeight;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      paint();
    };
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    return () => observer.disconnect();
  }, []);

  function pointFor(event: PointerEvent<HTMLCanvasElement>): Point {
    const rect = event.currentTarget.getBoundingClientRect();
    return {
      x: Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width)),
      y: Math.min(1, Math.max(0, (event.clientY - rect.top) / rect.height)),
    };
  }

  function handleDown(event: PointerEvent<HTMLCanvasElement>) {
    event.currentTarget.setPointerCapture(event.pointerId);
    current.current = [pointFor(event)];
    strokes.current.push(current.current);
    paint();
  }

  function handleMove(event: PointerEvent<HTMLCanvasElement>) {
    if (!current.current) return;
    current.current.push(pointFor(event));
    paint();
  }

  function handleUp() {
    if (!current.current) return;
    current.current = null;
    setHasInk(true);
    onChange(canvasRef.current?.toDataURL("image/png") ?? "");
  }

  function clear() {
    strokes.current = [];
    current.current = null;
    setHasInk(false);
    paint();
    onChange("");
  }

  return (
    <div className="sig">
      <label id={`${id}-label`} className="sig-label">
        Signature
      </label>
      <canvas
        id={id}
        ref={canvasRef}
        className="sig-pad"
        role="img"
        aria-labelledby={`${id}-label`}
        onPointerDown={handleDown}
        onPointerMove={handleMove}
        onPointerUp={handleUp}
        onPointerCancel={handleUp}
      />
      <div className="sig-foot">
        <span className="fine">{hasInk ? "Use Clear to sign again." : "Sign inside the box with your finger or mouse."}</span>
        <button type="button" className="btn btn-ghost btn-sm" onClick={clear} disabled={!hasInk}>
          Clear signature
        </button>
      </div>
    </div>
  );
}
