"use client";

import React, { useMemo, useRef, useState } from "react";
import {
  ZoomIn,
  ZoomOut,
  Maximize2,
  Ruler,
  Crosshair,
  Slash,
} from "lucide-react";
import { renderTechnicalSheetSvgString } from "@/lib/svg-sheet";
import { TechnicalSheetData, ViewFocus } from "@/lib/types";

interface Drawing2DCanvasProps {
  sheet: TechnicalSheetData;
  compact?: boolean;
}

const VIEW_TABS: Array<{ id: ViewFocus; label: string }> = [
  { id: "vsi", label: "Celoten list (4 pogledi)" },
  { id: "naris", label: "Naris" },
  { id: "tloris", label: "Tloris" },
  { id: "stranski", label: "Stranski ris" },
  { id: "prerez", label: "Prerez A–A" },
];

export default function Drawing2DCanvas({
  sheet,
  compact = false,
}: Drawing2DCanvasProps) {
  const [focusView, setFocusView] = useState<ViewFocus>("vsi");
  const [showDimensions, setShowDimensions] = useState(true);
  const [showCenterlines, setShowCenterlines] = useState(true);
  const [showHatching, setShowHatching] = useState(true);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const dragRef = useRef<{
    dragging: boolean;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
  }>({
    dragging: false,
    startX: 0,
    startY: 0,
    origX: 0,
    origY: 0,
  });

  const svgMarkup = useMemo(() => {
    const raw = renderTechnicalSheetSvgString(sheet, {
      focusView,
      showDimensions,
      showCenterlines,
      showHatching,
    });
    // Odstranimo XML glavo za vstavitev v HTML ter prilagodimo širino/višino v odzivni okvir
    // List mora biti centriran in čez celo širino platna (preserveAspectRatio = xMidYMid meet)
    return raw
      .replace(/^<\?xml[^>]*\?>\s*/i, "")
      .replace(/width="[^"]*"/, 'width="100%"')
      .replace(/height="[^"]*"/, 'height="100%"')
      .replace(/<svg/, '<svg preserveAspectRatio="xMidYMid meet" style="display:block;width:100%;height:100%"');
  }, [sheet, focusView, showDimensions, showCenterlines, showHatching]);

  const handleResetView = () => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (zoom <= 1 && pan.x === 0 && pan.y === 0 && compact) return;
    dragRef.current = {
      dragging: true,
      startX: e.clientX,
      startY: e.clientY,
      origX: pan.x,
      origY: pan.y,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current.dragging) return;
    const dx = e.clientX - dragRef.current.startX;
    const dy = e.clientY - dragRef.current.startY;
    setPan({
      x: dragRef.current.origX + dx,
      y: dragRef.current.origY + dy,
    });
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragRef.current.dragging) {
      dragRef.current.dragging = false;
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {
        // ignore
      }
    }
  };

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    if (compact) return;
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.12 : 0.9;
    setZoom((prev) => Math.min(4, Math.max(0.75, Number((prev * factor).toFixed(2)))));
  };

  return (
    <div className="flex h-full w-full min-w-0 flex-col bg-slate-200/70">
      {/* Zgornja orodna vrstica 2D risbe */}
      <div className="flex flex-wrap items-center justify-between gap-1.5 border-b border-slate-300 bg-white px-2.5 py-2">
        <div className="flex flex-wrap items-center gap-1">
          {VIEW_TABS.map((tab) => {
            const active = focusView === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setFocusView(tab.id);
                  handleResetView();
                }}
                className={`min-h-[36px] rounded-md px-2.5 py-1 text-xs font-semibold transition ${
                  active
                    ? "bg-blue-700 text-white shadow-xs"
                    : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                }`}
              >
                {compact && tab.id === "vsi" ? "4 pogledi" : tab.label}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-1">
          {!compact && (
            <>
              <button
                type="button"
                onClick={() => setShowDimensions((v) => !v)}
                title="Prikaži/skrij kotirne črte"
                className={`inline-flex min-h-[36px] items-center gap-1 rounded-md border px-2 text-xs font-medium ${
                  showDimensions
                    ? "border-blue-300 bg-blue-50 text-blue-800"
                    : "border-slate-200 bg-white text-slate-500"
                }`}
              >
                <Ruler className="h-3.5 w-3.5" />
                <span>Kote</span>
              </button>
              <button
                type="button"
                onClick={() => setShowCenterlines((v) => !v)}
                title="Prikaži/skrij središčnice"
                className={`inline-flex min-h-[36px] items-center gap-1 rounded-md border px-2 text-xs font-medium ${
                  showCenterlines
                    ? "border-sky-300 bg-sky-50 text-sky-800"
                    : "border-slate-200 bg-white text-slate-500"
                }`}
              >
                <Crosshair className="h-3.5 w-3.5" />
                <span>Središčnice</span>
              </button>
              <button
                type="button"
                onClick={() => setShowHatching((v) => !v)}
                title="Prikaži/skrij šrafuro prereza"
                className={`inline-flex min-h-[36px] items-center gap-1 rounded-md border px-2 text-xs font-medium ${
                  showHatching
                    ? "border-slate-400 bg-slate-100 text-slate-800"
                    : "border-slate-200 bg-white text-slate-500"
                }`}
              >
                <Slash className="h-3.5 w-3.5" />
                <span>Šrafura</span>
              </button>
            </>
          )}

          <div className="ml-1 flex items-center rounded-md border border-slate-300 bg-white">
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(0.75, Number((z - 0.2).toFixed(2))))}
              aria-label="Pomanjšaj 2D risbo"
              className="flex h-9 w-9 items-center justify-center text-slate-700 hover:bg-slate-100"
            >
              <ZoomOut className="h-4 w-4" />
            </button>
            <span className="px-1.5 text-xs font-semibold tabular-nums text-slate-700">
              {Math.round(zoom * 100)}%
            </span>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(4, Number((z + 0.2).toFixed(2))))}
              aria-label="Povečaj 2D risbo"
              className="flex h-9 w-9 items-center justify-center text-slate-700 hover:bg-slate-100"
            >
              <ZoomIn className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={handleResetView}
              aria-label="Prilagodi zaslonu"
              title="Ponastavi povečavo"
              className="flex h-9 w-9 items-center justify-center border-l border-slate-200 text-slate-700 hover:bg-slate-100"
            >
              <Maximize2 className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Platno s tehničnim listom A4/A3 — list čez celo širino platna, centriran */}
      <div
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onWheel={handleWheel}
        className="relative flex-1 overflow-hidden select-none touch-none"
        style={{
          backgroundImage:
            "radial-gradient(#cbd5e1 1px, transparent 1px)",
          backgroundSize: "16px 16px",
        }}
      >
        <div
          className="absolute inset-0 flex items-center justify-center p-2 sm:p-3 transition-transform duration-75"
          style={{
            transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
            transformOrigin: "center center",
          }}
        >
          <div
            className="h-full w-full overflow-hidden rounded-xs bg-white shadow-lg ring-1 ring-slate-300"
            style={{
              width: "100%",
              height: "100%",
              maxWidth: "100%",
              maxHeight: "100%",
            }}
            dangerouslySetInnerHTML={{ __html: svgMarkup }}
          />
        </div>

        {/* Statusna značka merila in lista */}
        <div className="pointer-events-none absolute bottom-2 left-2 rounded-md bg-slate-900/85 px-2.5 py-1 text-[11px] font-semibold text-white shadow-xs">
          List {sheet.format} ({sheet.sheetWidthMm}×{sheet.sheetHeightMm} mm) • Merilo{" "}
          {sheet.scaleLabel} • Enota: mm
        </div>
      </div>
    </div>
  );
}
