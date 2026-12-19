"use client";

import React from "react";
import {
  X,
  FolderOpen,
  Trash2,
  PlusCircle,
  HardDrive,
} from "lucide-react";
import { ProjectData } from "@/lib/types";
import { formatMmValue, formatSlDateTime, PREDLOGE } from "@/lib/presets";

interface LocalProjectsModalProps {
  open: boolean;
  onClose: () => void;
  projects: ProjectData[];
  currentProjectId: string;
  onSelectProject: (proj: ProjectData) => void;
  onCreateNewProject: () => void;
  onDeleteProject: (id: string) => void;
}

export default function LocalProjectsModal({
  open,
  onClose,
  projects,
  currentProjectId,
  onSelectProject,
  onCreateNewProject,
  onDeleteProject,
}: LocalProjectsModalProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/60 p-0 sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Projekti (samo ta brskalnik)"
    >
      <div className="flex max-h-[92vh] w-full max-w-xl flex-col overflow-hidden rounded-t-2xl bg-white shadow-2xl sm:rounded-2xl">
        {/* Glava okna */}
        <div className="flex items-center justify-between border-b border-slate-200 bg-slate-900 px-4 py-3.5 text-white">
          <div className="flex items-center gap-2 min-w-0">
            <HardDrive className="h-5 w-5 shrink-0 text-blue-400" />
            <h2 className="truncate text-base font-bold">
              Projekti (samo ta brskalnik)
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Zapri okno"
            className="flex h-10 w-10 items-center justify-center rounded-lg text-slate-300 hover:bg-slate-800 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Vsebina okna */}
        <div className="flex-1 overflow-y-auto p-4">
          <div className="mb-3 rounded-xl border border-slate-200 bg-slate-50 p-3">
            <div className="text-xs font-bold text-slate-800">
              Shranjevanje samo v tem brskalniku
            </div>
            <div className="mt-0.5 text-xs text-slate-600">
              Projekti se shranjujejo samo v tem brskalniku (localStorage). Brez prijave,
              brez baze in brez sinhronizacije med napravami.
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              onCreateNewProject();
              onClose();
            }}
            className="mb-3 flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl border-2 border-dashed border-blue-300 bg-blue-50/50 px-4 py-2.5 text-sm font-bold text-blue-800 hover:bg-blue-50"
          >
            <PlusCircle className="h-5 w-5" />
            <span>Ustvari nov prazen projekt</span>
          </button>

          {projects.length === 0 ? (
            <p className="py-6 text-center text-sm text-slate-500">
              Še nimate shranjenih projektov. Kliknite »Shrani« v zgornji vrstici.
            </p>
          ) : (
            <div className="space-y-2">
              {projects.map((proj) => {
                const isCurrent = proj.id === currentProjectId;
                const preset = PREDLOGE[proj.templateId] ?? PREDLOGE.ograja;
                return (
                  <div
                    key={proj.id}
                    className={`flex items-center justify-between gap-2 rounded-xl border p-3 transition ${
                      isCurrent
                        ? "border-blue-500 bg-blue-50/50 ring-1 ring-blue-400"
                        : "border-slate-200 bg-white hover:border-slate-300"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        onSelectProject(proj);
                        onClose();
                      }}
                      className="min-w-0 flex-1 text-left"
                    >
                      <div className="flex items-center gap-2">
                        <FolderOpen className="h-4 w-4 shrink-0 text-blue-700" />
                        <span className="truncate text-sm font-bold text-slate-900">
                          {proj.name}
                        </span>
                        {isCurrent && (
                          <span className="rounded bg-blue-700 px-1.5 py-0.5 text-[10px] font-bold text-white">
                            Odprt
                          </span>
                        )}
                      </div>
                      <div className="mt-1 text-xs text-slate-600 tabular-nums">
                        {preset.name} • {formatMmValue(proj.dimensions.lengthMm)} ×{" "}
                        {formatMmValue(proj.dimensions.widthMm)} ×{" "}
                        {formatMmValue(proj.dimensions.heightMm)} mm • {proj.sheetFormat}
                      </div>
                      <div className="mt-0.5 text-[11px] text-slate-400">
                        Posodobljeno: {formatSlDateTime(proj.updatedAt)}
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => onDeleteProject(proj.id)}
                      aria-label={`Izbriši projekt ${proj.name}`}
                      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-slate-400 hover:bg-red-50 hover:text-red-600"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
