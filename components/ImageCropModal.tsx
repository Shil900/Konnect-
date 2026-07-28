"use client";

import { useEffect, useRef, useState } from "react";

const VIEW_SIZE = 280; // px -- the square crop viewport shown on screen
const OUTPUT_SIZE = 512; // px -- exported square image resolution

// A lightweight drag-to-pan + slider-to-zoom cropper, built on a plain
// <canvas> rather than an npm cropper library -- keeps this dependency
// -free, and a profile photo only needs "cover the circle, let me pick
// which part shows," not a full freeform crop-rectangle tool.
export default function ImageCropModal({
  imageSrc,
  onCancel,
  onCropped,
}: {
  imageSrc: string;
  onCancel: () => void;
  onCropped: (blob: Blob) => void;
}) {
  const imgRef = useRef<HTMLImageElement>(null);
  const dragState = useRef<{ startX: number; startY: number; origX: number; origY: number } | null>(null);
  const [naturalSize, setNaturalSize] = useState({ w: 0, h: 0 });
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [processing, setProcessing] = useState(false);

  // At zoom=1 the image's shorter side exactly fills the viewport (a
  // "cover" fit), same idea as Avatar's own object-cover.
  const baseScale = naturalSize.w && naturalSize.h ? VIEW_SIZE / Math.min(naturalSize.w, naturalSize.h) : 1;
  const scale = baseScale * zoom;
  const displayW = naturalSize.w * scale;
  const displayH = naturalSize.h * scale;

  function clamp(x: number, y: number) {
    const maxX = Math.max(0, (displayW - VIEW_SIZE) / 2);
    const maxY = Math.max(0, (displayH - VIEW_SIZE) / 2);
    return { x: Math.min(maxX, Math.max(-maxX, x)), y: Math.min(maxY, Math.max(-maxY, y)) };
  }

  function handleImgLoad() {
    const img = imgRef.current;
    if (!img) return;
    setNaturalSize({ w: img.naturalWidth, h: img.naturalHeight });
    setOffset({ x: 0, y: 0 });
    setZoom(1);
  }

  useEffect(() => {
    // Re-clamp whenever zoom (or the image) changes -- zooming out can
    // otherwise leave a pan offset that's now out of bounds.
    setOffset((o) => clamp(o.x, o.y));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [zoom, naturalSize.w, naturalSize.h]);

  function handlePointerDown(e: React.PointerEvent) {
    (e.target as Element).setPointerCapture(e.pointerId);
    dragState.current = { startX: e.clientX, startY: e.clientY, origX: offset.x, origY: offset.y };
  }
  function handlePointerMove(e: React.PointerEvent) {
    if (!dragState.current) return;
    const dx = e.clientX - dragState.current.startX;
    const dy = e.clientY - dragState.current.startY;
    setOffset(clamp(dragState.current.origX + dx, dragState.current.origY + dy));
  }
  function handlePointerUp() {
    dragState.current = null;
  }

  async function handleSave() {
    const img = imgRef.current;
    if (!img || !naturalSize.w) return;
    setProcessing(true);
    try {
      const canvas = document.createElement("canvas");
      canvas.width = OUTPUT_SIZE;
      canvas.height = OUTPUT_SIZE;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        setProcessing(false);
        return;
      }

      // Map the on-screen square viewport back to source-image pixels.
      const sSize = VIEW_SIZE / scale;
      const sx = naturalSize.w / 2 - (VIEW_SIZE / 2 + offset.x) / scale;
      const sy = naturalSize.h / 2 - (VIEW_SIZE / 2 + offset.y) / scale;

      ctx.drawImage(img, sx, sy, sSize, sSize, 0, 0, OUTPUT_SIZE, OUTPUT_SIZE);

      canvas.toBlob(
        (blob) => {
          setProcessing(false);
          if (blob) onCropped(blob);
        },
        "image/jpeg",
        0.9
      );
    } catch {
      setProcessing(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl p-5 w-full max-w-xs flex flex-col items-center gap-4">
        <p className="text-sm font-semibold self-start">Adjust your photo</p>

        <div
          className="relative overflow-hidden rounded-full bg-gray-100 touch-none select-none cursor-move"
          style={{ width: VIEW_SIZE, height: VIEW_SIZE }}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerLeave={handlePointerUp}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            ref={imgRef}
            src={imageSrc}
            alt=""
            onLoad={handleImgLoad}
            draggable={false}
            className="absolute top-1/2 left-1/2 pointer-events-none max-w-none"
            style={{
              width: displayW || undefined,
              height: displayH || undefined,
              transform: `translate(-50%, -50%) translate(${offset.x}px, ${offset.y}px)`,
            }}
          />
        </div>

        <div className="w-full flex items-center gap-2">
          <span className="text-xs text-gray-400">－</span>
          <input
            type="range"
            min={1}
            max={3}
            step={0.01}
            value={zoom}
            onChange={(e) => setZoom(Number(e.target.value))}
            className="flex-1"
          />
          <span className="text-xs text-gray-400">＋</span>
        </div>

        <p className="text-xs text-gray-400 -mt-2">Drag to reposition, use the slider to zoom</p>

        <div className="flex items-center gap-2 w-full">
          <button
            type="button"
            onClick={onCancel}
            className="flex-1 text-sm font-medium text-gray-600 border border-gray-200 rounded-full py-2"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={processing}
            className="flex-1 text-sm font-semibold text-white bg-gradient-to-br from-[#3B2E8C] to-[#F2941D] rounded-full py-2 disabled:opacity-50"
          >
            {processing ? "Saving..." : "Save"}
          </button>
        </div>
      </div>
    </div>
  );
}
