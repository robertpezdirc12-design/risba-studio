"use client";

import React, { useState } from "react";
import { CheckSquare, Square, Scissors, FileDown } from "lucide-react";
import { BomItem, CadComputationResult } from "@/lib/types";
import { formatDecimalSl } from "@/lib/presets";

interface BomCutListPanelProps {
  calc: CadComputationResult;
  onExportPdf: () => void;
}

function CutProfileDiagram({ item }: { item: BomItem }) {
  // Vizualni tehnični prikaz oblike reza za zajeralno žago
  const leftOffset =
    item.kotRezaLeviDeg < 88
      ? Math.min(18, Math.round((90 - item.kotRezaLeviDeg) * 0.35))
      : 0;
  const rightOffset =
    item.kotRezaDesniDeg < 88
      ? Math.min(18, Math.round((90 - item.kotRezaDesniDeg) * 0.35))
      : 0;

  const p1 = `${6 + leftOffset},4`;
  const p2 = `${114 - rightOffset},4`;
  const p3 = `114,24`;
  const p4 = `6,24`;

  return (
    <div className="flex flex-col items-center">
      <svg
        width="120"
        height="28"
        viewBox="0 0 120 28"
        className="overflow-visible"
        aria-label={`Prikaz reza ${item.kotRezaLeviDeg}° / ${item.kotRezaDesniDeg}°`}
      >
        <polygon
          points={`${p1} ${p2} ${p3} ${p4}`}
          fill="#dbeafe"
          stroke="#1e3a8a"
          strokeWidth="1.6"
        />
        <text
          x="60"
          y="17"
          textAnchor="middle"
          fontSize="9.5"
          fontWeight="700"
          fill="#0f172a"
        >
          {item.dolzinaMm} mm
        </text>
      </svg>
      <span className="text-[11px] font-semibold text-slate-600 tabular-nums">
        L: {item.kotRezaLeviDeg}° • D: {item.kotRezaDesniDeg}°
      </span>
    </div>
  );
}

export default function BomCutListPanel({
  calc,
  onExportPdf,
}: BomCutListPanelProps) {
  const [checkedKeys, setCheckedKeys] = useState<Record<string, boolean>>({});

  const toggleChecked = (oznaka: string) => {
    setCheckedKeys((prev) => ({ ...prev, [oznaka]: !prev[oznaka] }));
  };

  return (
    <div className="flex h-full w-full min-w-0 flex-col overflow-y-auto bg-slate-50 p-3 sm:p-5">
      {/* Zgornja glava kosovnice */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3.5 shadow-xs">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <Scissors className="h-5 w-5 shrink-0 text-blue-700" />
            <h2 className="truncate text-base font-bold text-slate-900 sm:text-lg">
              Kosovnica in rezalni seznam
            </h2>
          </div>
          <p className="mt-0.5 text-xs text-slate-600">
            Projekt: <strong className="text-slate-800">{calc.sheet.projectName}</strong> •
            Datum: {calc.sheet.dateSl} • Vse mere so v mm
          </p>
        </div>

        <button
          type="button"
          onClick={onExportPdf}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white shadow-xs hover:bg-blue-800"
        >
          <FileDown className="h-4 w-4" />
          <span>Izvozi PDF (risba + kosovnica)</span>
        </button>
      </div>

      {/* Tehnični povzetek količin (brez cen!) */}
      <div className="mb-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-3">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
            Skupaj elementov
          </div>
          <div className="mt-1 text-lg font-bold text-slate-900 tabular-nums">
            {calc.summary.skupajDelov} kos
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-3">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
            Pozicije v kosovnici
          </div>
          <div className="mt-1 text-lg font-bold text-blue-700 tabular-nums">
            {calc.summary.razlicnihPozicij} poz.
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-3">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
            Skupaj profilov / letev
          </div>
          <div className="mt-1 text-lg font-bold text-slate-900 tabular-nums">
            {formatDecimalSl(calc.summary.skupnaDolzinaProfilovM)} m
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-3">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
            Skupaj površina plošč
          </div>
          <div className="mt-1 text-lg font-bold text-slate-900 tabular-nums">
            {formatDecimalSl(calc.summary.skupnaPovrsinaPloscM2)} m²
          </div>
        </div>
      </div>

      {/* Mobilni prikaz kartic (< 768px) — brez vodoravnega drsenja na 360px telefonu! */}
      <div className="space-y-2.5 md:hidden">
        {calc.bom.map((item) => {
          const isDone = !!checkedKeys[item.oznaka];
          return (
            <div
              key={item.oznaka}
              className={`rounded-xl border p-3 transition ${
                isDone
                  ? "border-emerald-300 bg-emerald-50/60"
                  : "border-slate-200 bg-white shadow-xs"
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <button
                  type="button"
                  onClick={() => toggleChecked(item.oznaka)}
                  className="flex min-h-[44px] items-center gap-2.5 text-left"
                >
                  {isDone ? (
                    <CheckSquare className="h-6 w-6 shrink-0 text-emerald-600" />
                  ) : (
                    <Square className="h-6 w-6 shrink-0 text-slate-400" />
                  )}
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="rounded bg-blue-100 px-2 py-0.5 text-xs font-bold text-blue-800">
                        {item.oznaka}
                      </span>
                      <span className="text-sm font-bold text-slate-900">
                        {item.kolicina} ×
                      </span>
                    </div>
                    <div
                      className={`mt-0.5 text-sm font-semibold ${
                        isDone ? "line-through text-slate-500" : "text-slate-900"
                      }`}
                    >
                      {item.naziv}
                    </div>
                  </div>
                </button>

                <div className="text-right">
                  <div className="text-base font-extrabold text-blue-800 tabular-nums">
                    {item.dolzinaMm} mm
                  </div>
                  <div className="text-[11px] text-slate-500 tabular-nums">
                    {item.sirinaMm} × {item.debelinaMm} mm
                  </div>
                </div>
              </div>

              <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2.5">
                <div className="min-w-0 text-xs text-slate-600">
                  <div className="font-medium text-slate-700">{item.specifikacija}</div>
                  <div className="truncate text-[11px] text-slate-500">
                    Material: {item.material}
                  </div>
                </div>
                <CutProfileDiagram item={item} />
              </div>
            </div>
          );
        })}
      </div>

      {/* Namizni prikaz tabele (>= 768px) */}
      <div className="hidden overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs md:block">
        <table className="w-full border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-100 text-xs font-bold uppercase tracking-wider text-slate-700">
              <th className="px-3 py-3">Odrezano</th>
              <th className="px-3 py-3">Poz.</th>
              <th className="px-3 py-3">Naziv dela &amp; prerez</th>
              <th className="px-3 py-3">Rezalna dolžina</th>
              <th className="px-3 py-3">Širina × debelina</th>
              <th className="px-3 py-3">Količina</th>
              <th className="px-3 py-3">Material</th>
              <th className="px-3 py-3 text-center">Rezalni koti (L / D)</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {calc.bom.map((item) => {
              const isDone = !!checkedKeys[item.oznaka];
              return (
                <tr
                  key={item.oznaka}
                  className={isDone ? "bg-emerald-50/50" : "hover:bg-slate-50"}
                >
                  <td className="px-3 py-2.5">
                    <button
                      type="button"
                      onClick={() => toggleChecked(item.oznaka)}
                      aria-label={`Označi pozicijo ${item.oznaka} kot odrezano`}
                      className="flex h-9 w-9 items-center justify-center rounded-md hover:bg-slate-100"
                    >
                      {isDone ? (
                        <CheckSquare className="h-5 w-5 text-emerald-600" />
                      ) : (
                        <Square className="h-5 w-5 text-slate-400" />
                      )}
                    </button>
                  </td>
                  <td className="px-3 py-2.5">
                    <span className="rounded bg-blue-100 px-2 py-1 text-xs font-bold text-blue-800">
                      {item.oznaka}
                    </span>
                  </td>
                  <td className="px-3 py-2.5">
                    <div
                      className={`font-semibold ${
                        isDone ? "line-through text-slate-500" : "text-slate-900"
                      }`}
                    >
                      {item.naziv}
                    </div>
                    <div className="text-xs text-slate-500">{item.specifikacija}</div>
                  </td>
                  <td className="px-3 py-2.5 font-bold text-blue-800 tabular-nums">
                    {item.dolzinaMm} mm
                  </td>
                  <td className="px-3 py-2.5 text-slate-700 tabular-nums">
                    {item.sirinaMm} × {item.debelinaMm} mm
                  </td>
                  <td className="px-3 py-2.5 font-bold text-slate-900 tabular-nums">
                    {item.kolicina} kos
                  </td>
                  <td className="max-w-[200px] truncate px-3 py-2.5 text-xs text-slate-600">
                    {item.material}
                  </td>
                  <td className="px-3 py-2">
                    <CutProfileDiagram item={item} />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
