"use client";

import { useEffect, useRef, useState } from "react";
import { useSocket } from "./SocketProvider";

type StrokeOp = { type: "stroke"; x0: number; y0: number; x1: number; y1: number; color: string; size: number };
type ClearOp = { type: "clear" };
type WhiteboardOp = StrokeOp | ClearOp;

const COLORS = ["#111827", "#ef4444", "#2563eb", "#16a34a", "#f59e0b"];

// Ephemeral, not persisted -- strokes are relayed live over the meeting's
// Socket.io room (server.ts's "meeting:whiteboard" event) so everyone
// currently in the call sees the same drawing in real time; "Save" just
// exports the current canvas as a PNG rather than writing every stroke to
// the database.
export default function MeetingWhiteboard({ meetingId }: { meetingId: string }) {
  const socket = useSocket();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const drawingRef = useRef(false);
  const lastPointRef = useRef<{ x: number; y: number } | null>(null);
  const [color, setColor] = useState(COLORS[0]);
  const [size, setSize] = useState(3);
  const [erasing, setErasing] = useState(false);

  function getCtx() {
    return canvasRef.current?.getContext("2d") ?? null;
  }

  function drawSegment(op: StrokeOp) {
    const canvas = canvasRef.current;
    const ctx = getCtx();
    if (!canvas || !ctx) return;
    ctx.strokeStyle = op.color;
    ctx.lineWidth = op.size;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(op.x0 * canvas.width, op.y0 * canvas.height);
    ctx.lineTo(op.x1 * canvas.width, op.y1 * canvas.height);
    ctx.stroke();
  }

  function clearCanvas() {
    const canvas = canvasRef.current;
    const ctx = getCtx();
    if (!canvas || !ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
  }

  useEffect(() => {
    if (!socket) return;
    const onOp = (data: { meetingId: string; op: WhiteboardOp }) => {
      if (data.meetingId !== meetingId) return;
      if (data.op.type === "clear") clearCanvas();
      else drawSegment(data.op);
    };
    socket.on("meeting:whiteboard", onOp);
    return () => {
      socket.off("meeting:whiteboard", onOp);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [socket, meetingId]);

  function toNormalized(e: React.PointerEvent<HTMLCanvasElement>) {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    return { x: (e.clientX - rect.left) / rect.width, y: (e.clientY - rect.top) / rect.height };
  }

  function handlePointerDown(e: React.PointerEvent<HTMLCanvasElement>) {
    drawingRef.current = true;
    lastPointRef.current = toNormalized(e);
  }

  function handlePointerMove(e: React.PointerEvent<HTMLCanvasElement>) {
    if (!drawingRef.current || !lastPointRef.current) return;
    const point = toNormalized(e);
    const op: StrokeOp = {
      type: "stroke",
      x0: lastPointRef.current.x,
      y0: lastPointRef.current.y,
      x1: point.x,
      y1: point.y,
      color: erasing ? "#ffffff" : color,
      size: erasing ? size * 6 : size,
    };
    drawSegment(op);
    socket?.emit("meeting:whiteboard", { meetingId, op });
    lastPointRef.current = point;
  }

  function handlePointerUp() {
    drawingRef.current = false;
    lastPointRef.current = null;
  }

  function handleClear() {
    clearCanvas();
    socket?.emit("meeting:whiteboard", { meetingId, op: { type: "clear" } });
  }

  function handleSave() {
    const canvas = canvasRef.current;
    if (!canvas) return;
    // The canvas has a transparent background by default -- flatten onto
    // white first so the exported PNG doesn't look broken.
    const flattened = document.createElement("canvas");
    flattened.width = canvas.width;
    flattened.height = canvas.height;
    const fctx = flattened.getContext("2d")!;
    fctx.fillStyle = "#ffffff";
    fctx.fillRect(0, 0, flattened.width, flattened.height);
    fctx.drawImage(canvas, 0, 0);
    const link = document.createElement("a");
    link.download = `whiteboard-${meetingId}.png`;
    link.href = flattened.toDataURL("image/png");
    link.click();
  }

  return (
    <div className="bg-white border border-gray-200 rounded-xl mb-3 p-2">
      <div className="flex items-center gap-2 mb-2 flex-wrap text-xs">
        {COLORS.map((c) => (
          <button
            key={c}
            onClick={() => {
              setColor(c);
              setErasing(false);
            }}
            className={`w-5 h-5 rounded-full border-2 ${color === c && !erasing ? "border-gray-700" : "border-transparent"}`}
            style={{ backgroundColor: c }}
            aria-label={`Color ${c}`}
          />
        ))}
        <input
          type="range"
          min={1}
          max={10}
          value={size}
          onChange={(e) => setSize(Number(e.target.value))}
          className="w-20"
          aria-label="Brush size"
        />
        <button
          onClick={() => setErasing((s) => !s)}
          className={`border rounded-full px-2 py-1 ${erasing ? "bg-gray-700 text-white border-gray-700" : "border-gray-200"}`}
        >
          Eraser
        </button>
        <div className="flex-1" />
        <button onClick={handleClear} className="text-red-600 hover:underline">
          Clear
        </button>
        <button onClick={handleSave} className="text-accent font-semibold hover:underline">
          Save as image
        </button>
      </div>
      <canvas
        ref={canvasRef}
        width={800}
        height={420}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerLeave={handlePointerUp}
        className="w-full h-[300px] bg-white border border-gray-100 rounded-lg touch-none cursor-crosshair"
      />
    </div>
  );
}
