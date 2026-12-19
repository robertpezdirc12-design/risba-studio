"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Compass,
  Save,
  FolderOpen,
  UserCheck,
  Mail,
  FileDown,
  Box,
  FileSpreadsheet,
  Sliders,
  FileText,
  Download,
  Columns2,
  Minus,
  Plus,
  Maximize2,
  Minimize2,
  Check,
  Fence,
  LayoutGrid,
  TrendingUp,
  Table2,
  Archive,
  Square as SquareIcon,
  Layers,
} from "lucide-react";
import { computeCadProject } from "@/lib/cad-engine";
import {
  exportProjectDxf,
  exportProjectPdf,
  exportProjectPng,
  exportProjectSvg,
} from "@/lib/exporters-client";
import {
  formatSlDate,
  MATERIALI_SL,
  MERILA_MOZNOSTI,
  PREDLOGE,
  PREDLOGE_SEZNAM,
} from "@/lib/presets";
import {
  AuthUser,
  DimensionsMm,
  ProjectData,
  ScaleMode,
  SheetFormat,
  TemplateId,
} from "@/lib/types";
import Drawing2DCanvas from "./Drawing2DCanvas";
import Preview3DCanvas from "./Preview3DCanvas";
import BomCutListPanel from "./BomCutListPanel";
import AuthProjectsModal from "./AuthProjectsModal";

const LOCAL_STORAGE_PROJECTS_KEY = "risba_studio_projects_v1";
const LOCAL_STORAGE_ACTIVE_KEY = "risba_studio_active_v1";

function createDefaultProject(templateId: TemplateId = "ograja"): ProjectData {
  const preset = PREDLOGE[templateId];
  const uid =
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID()
      : `proj-${Date.now()}`;

  return {
    id: uid,
    name: preset.defaultProjectName,
    templateId,
    material: preset.defaultMaterial,
    sheetFormat: "A4",
    scaleMode: "auto",
    authorNote: "Preveri mere na objektu pred razrezom.",
    dimensions: { ...preset.defaultDimensions },
    updatedAt: new Date().toISOString(),
  };
}

function getTemplateIcon(id: TemplateId) {
  switch (id) {
    case "ograja":
      return Fence;
    case "terasa":
      return LayoutGrid;
    case "stopnice":
      return TrendingUp;
    case "miza":
      return Table2;
    case "omara":
      return Archive;
    case "okvir":
      return SquareIcon;
    case "polica":
      return Layers;
  }
}

export default function RisbaStudioApp({
  initialUser,
}: {
  initialUser: AuthUser | null;
}) {
  const [user, setUser] = useState<AuthUser | null>(initialUser);
  const [project, setProject] = useState<ProjectData>(() =>
    createDefaultProject("ograja")
  );
  const [savedProjects, setSavedProjects] = useState<ProjectData[]>([]);
  // Spomin mer po predlogah: ob menjavi predloge se vrnejo zadnje vnesene mere te predloge
  const [dimMemory, setDimMemory] = useState<
    Partial<Record<TemplateId, DimensionsMm>>
  >({});
  const [rawInputs, setRawInputs] = useState<
    Partial<Record<keyof DimensionsMm, string>>
  >({});

  // Pogledi na namizju in telefonu
  const [desktopTab, setDesktopTab] = useState<"2d" | "3d" | "split" | "kosovnica">(
    "split"
  );
  const [mobilePreviewMode, setMobilePreviewMode] = useState<"2d" | "3d">("2d");
  const [mobilePreviewTall, setMobilePreviewTall] = useState(false);
  const [mobileSection, setMobileSection] = useState<
    "mere" | "glava" | "kosovnica" | "izvoz"
  >("mere");

  // Modal, shranjevanje in obvestila
  const [modalOpen, setModalOpen] = useState(false);
  const [modalInitialTab, setModalInitialTab] = useState<"projekti" | "prijava">(
    "projekti"
  );
  const [saving, setSaving] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [exportBusy, setExportBusy] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 3500);
  }, []);

  // Takojšnji parametrični izračun ob vsaki spremembi mere!
  const calc = useMemo(() => computeCadProject(project), [project]);

  // Naloži lokalno shranjene projekte ob zagonu
  useEffect(() => {
    try {
      const rawList = localStorage.getItem(LOCAL_STORAGE_PROJECTS_KEY);
      const rawActive = localStorage.getItem(LOCAL_STORAGE_ACTIVE_KEY);
      if (rawList) {
        const parsed = JSON.parse(rawList) as ProjectData[];
        if (Array.isArray(parsed) && parsed.length > 0) {
          setSavedProjects(parsed);
        }
      }
      if (rawActive) {
        const parsedActive = JSON.parse(rawActive) as ProjectData;
        if (parsedActive && parsedActive.templateId && parsedActive.dimensions) {
          setProject(parsedActive);
        }
      }
    } catch {
      // ignore localStorage errors
    }
  }, []);

  // Sproti shranjuj trenutno aktivni osnutek v localStorage
  useEffect(() => {
    try {
      localStorage.setItem(LOCAL_STORAGE_ACTIVE_KEY, JSON.stringify(project));
    } catch {
      // ignore
    }
  }, [project]);

  const fetchCloudProjects = useCallback(async () => {
    setSyncing(true);
    try {
      const res = await fetch("/api/projects", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data.projects)) {
          setSavedProjects(data.projects);
          localStorage.setItem(
            LOCAL_STORAGE_PROJECTS_KEY,
            JSON.stringify(data.projects)
          );
          setLastSyncedAt(data.syncedAt || new Date().toISOString());
        }
      }
    } catch {
      // ignore offline
    } finally {
      setSyncing(false);
    }
  }, []);

  // Če je uporabnik prijavljen, sinhroniziramo ob zagonu in ob vrnitvi v zavihek (sinhronizacija med napravami)
  useEffect(() => {
    if (!user) return;
    fetchCloudProjects();

    const onVisibility = () => {
      if (document.visibilityState === "visible") {
        fetchCloudProjects();
      }
    };
    window.addEventListener("visibilitychange", onVisibility);
    return () => window.removeEventListener("visibilitychange", onVisibility);
  }, [user, fetchCloudProjects]);

  const handleTemplateSelect = (tplId: TemplateId) => {
    const preset = PREDLOGE[tplId];
    const mem: Partial<Record<TemplateId, DimensionsMm>> = {
      ...dimMemory,
      [project.templateId]: project.dimensions,
    };
    setDimMemory(mem);
    setRawInputs({});
    setProject((prev) => ({
      ...prev,
      templateId: tplId,
      name: preset.defaultProjectName,
      material: preset.defaultMaterial,
      dimensions: { ...(mem[tplId] ?? preset.defaultDimensions) },
      updatedAt: new Date().toISOString(),
    }));
  };

  const handleDimensionInputChange = (key: keyof DimensionsMm, rawVal: string) => {
    setRawInputs((prev) => ({ ...prev, [key]: rawVal }));
    const normalized = rawVal.replace(",", ".").trim();
    if (normalized === "" || normalized === "-") return;
    const numeric = Number(normalized);
    if (Number.isFinite(numeric) && numeric > 0) {
      setProject((prev) => ({
        ...prev,
        dimensions: {
          ...prev.dimensions,
          [key]: numeric,
        },
        updatedAt: new Date().toISOString(),
      }));
    }
  };

  const handleDimensionBlur = (
    key: keyof DimensionsMm,
    min: number,
    max: number
  ) => {
    setRawInputs((prev) => {
      const next = { ...prev };
      delete next[key];
      return next;
    });
    setProject((prev) => {
      const cur = prev.dimensions[key];
      const clamped = Math.min(max, Math.max(min, Math.round(cur * 10) / 10));
      return {
        ...prev,
        dimensions: {
          ...prev.dimensions,
          [key]: clamped,
        },
        updatedAt: new Date().toISOString(),
      };
    });
  };

  const handleDimensionStep = (
    key: keyof DimensionsMm,
    delta: number,
    min: number,
    max: number
  ) => {
    setRawInputs((prev) => {
      const next = { ...prev };
      delete next[key];
      return next;
    });
    setProject((prev) => {
      const nextVal = Math.min(
        max,
        Math.max(min, Math.round((prev.dimensions[key] + delta) * 10) / 10)
      );
      return {
        ...prev,
        dimensions: {
          ...prev.dimensions,
          [key]: nextVal,
        },
        updatedAt: new Date().toISOString(),
      };
    });
  };

  const handleSaveProject = async () => {
    setSaving(true);
    const updatedProj: ProjectData = {
      ...project,
      updatedAt: new Date().toISOString(),
    };
    setProject(updatedProj);

    // Lokalno posodobi seznam
    const nextLocal = [
      updatedProj,
      ...savedProjects.filter((p) => p.id !== updatedProj.id),
    ];
    setSavedProjects(nextLocal);
    try {
      localStorage.setItem(LOCAL_STORAGE_PROJECTS_KEY, JSON.stringify(nextLocal));
    } catch {
      // ignore
    }

    if (user) {
      try {
        const res = await fetch("/api/projects", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ project: updatedProj }),
        });
        if (res.ok) {
          const data = await res.json();
          if (Array.isArray(data.projects)) {
            setSavedProjects(data.projects);
            localStorage.setItem(
              LOCAL_STORAGE_PROJECTS_KEY,
              JSON.stringify(data.projects)
            );
          }
          setLastSyncedAt(data.syncedAt || new Date().toISOString());
          showToast("Projekt shranjen in sinhroniziran v oblak.");
        } else {
          showToast("Shranjeno lokalno na napravi.");
        }
      } catch {
        showToast("Shranjeno lokalno na napravi.");
      }
    } else {
      showToast("Projekt shranjen na napravi. Za sinhronizacijo se prijavite z e-pošto.");
    }
    setSaving(false);
  };

  const handleAuthSuccess = async (loggedInUser: AuthUser) => {
    setUser(loggedInUser);
    // Ob prijavi prenesemo morebitne lokalne projekte in trenutni osnutek v uporabnikov oblak!
    const localToSync =
      savedProjects.length > 0 ? savedProjects : [project];
    try {
      const res = await fetch("/api/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ projects: localToSync }),
      });
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data.projects)) {
          setSavedProjects(data.projects);
          localStorage.setItem(
            LOCAL_STORAGE_PROJECTS_KEY,
            JSON.stringify(data.projects)
          );
        }
        setLastSyncedAt(data.syncedAt || new Date().toISOString());
      }
    } catch {
      await fetchCloudProjects();
    }
    showToast(`Prijavljeni kot ${loggedInUser.email}`);
  };

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" }).catch(() => undefined);
    setUser(null);
    setLastSyncedAt(null);
    setModalOpen(false);
    showToast("Uspešno ste se odjavili.");
  };

  const handleDeleteProject = async (id: string) => {
    const filtered = savedProjects.filter((p) => p.id !== id);
    setSavedProjects(filtered);
    try {
      localStorage.setItem(LOCAL_STORAGE_PROJECTS_KEY, JSON.stringify(filtered));
    } catch {
      // ignore
    }
    if (user) {
      await fetch(`/api/projects/${encodeURIComponent(id)}`, {
        method: "DELETE",
      }).catch(() => undefined);
    }
    showToast("Projekt je bil izbrisan.");
  };

  const runExport = async (kind: "pdf" | "svg" | "dxf" | "png") => {
    setExportBusy(kind);
    try {
      if (kind === "pdf") {
        await exportProjectPdf(calc);
        showToast(
          `Izvožen PDF v točnem merilu ${calc.sheet.scaleLabel} (${calc.sheet.format}).`
        );
      } else if (kind === "svg") {
        exportProjectSvg(calc);
        showToast(`Izvožena vektorska risba SVG (${calc.sheet.format}).`);
      } else if (kind === "dxf") {
        exportProjectDxf(calc);
        showToast("Izvožena datoteka AutoCAD DXF (1:1 v mm).");
      } else {
        await exportProjectPng(calc);
        showToast("Izvožena visokoločljivostna slika PNG.");
      }
    } catch (err) {
      console.error(err);
      showToast("Pri izvozu je prišlo do napake.");
    } finally {
      setExportBusy(null);
    }
  };

  const activePreset = PREDLOGE[project.templateId] ?? PREDLOGE.ograja;

  const renderDimensionsForm = () => (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between">
        <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-600">
          Mere v milimetrih (takojšnja posodobitev)
        </h3>
        <span className="rounded bg-blue-100 px-2 py-0.5 text-[11px] font-bold text-blue-800">
          vse v mm / °
        </span>
      </div>

      {activePreset.fields.map((field) => {
        const currentVal = project.dimensions[field.key];
        const displayVal =
          rawInputs[field.key] !== undefined
            ? rawInputs[field.key]!
            : String(currentVal);

        return (
          <div
            key={field.key}
            className="rounded-xl border border-slate-200 bg-white p-2.5 shadow-2xs"
          >
            <div className="mb-1.5 flex items-baseline justify-between gap-2">
              <label
                htmlFor={`dim-${field.key}`}
                className="text-sm font-bold text-slate-900"
              >
                <span className="mr-1.5 inline-flex h-5 w-5 items-center justify-center rounded bg-slate-800 text-[11px] font-extrabold text-white">
                  {field.shortSymbol}
                </span>
                {field.label}
              </label>
              <span className="text-xs font-semibold text-slate-500">
                [{field.unit}]
              </span>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() =>
                  handleDimensionStep(field.key, -field.step, field.min, field.max)
                }
                aria-label={`Zmanjšaj ${field.label} za ${field.step} ${field.unit}`}
                className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-slate-300 bg-slate-100 text-slate-800 active:bg-slate-200 hover:bg-slate-200"
              >
                <Minus className="h-5 w-5" />
              </button>

              <div className="relative min-w-0 flex-1">
                <input
                  id={`dim-${field.key}`}
                  type="text"
                  inputMode="decimal"
                  value={displayVal}
                  onChange={(e) =>
                    handleDimensionInputChange(field.key, e.target.value)
                  }
                  onBlur={() =>
                    handleDimensionBlur(field.key, field.min, field.max)
                  }
                  className="h-12 w-full rounded-xl border border-slate-300 bg-white pr-11 pl-3 text-center text-lg font-extrabold text-slate-900 tabular-nums focus:border-blue-600 focus:ring-2 focus:ring-blue-200 focus:outline-hidden"
                />
                <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-xs font-bold text-slate-500">
                  {field.unit}
                </span>
              </div>

              <button
                type="button"
                onClick={() =>
                  handleDimensionStep(field.key, field.step, field.min, field.max)
                }
                aria-label={`Povečaj ${field.label} za ${field.step} ${field.unit}`}
                className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-slate-300 bg-slate-100 text-slate-800 active:bg-slate-200 hover:bg-slate-200"
              >
                <Plus className="h-5 w-5" />
              </button>
            </div>

            <p className="mt-1 text-[11px] text-slate-500">{field.helper}</p>
          </div>
        );
      })}
    </div>
  );

  const renderTitleBlockForm = () => (
    <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-3 shadow-2xs">
      <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-600">
        Glava risbe, material in list A3/A4
      </h3>

      <div>
        <label
          htmlFor="proj-name"
          className="block text-xs font-bold text-slate-700"
        >
          Ime izdelka / projekta
        </label>
        <input
          id="proj-name"
          type="text"
          value={project.name}
          onChange={(e) =>
            setProject((prev) => ({
              ...prev,
              name: e.target.value,
              updatedAt: new Date().toISOString(),
            }))
          }
          className="mt-1 min-h-[46px] w-full rounded-xl border border-slate-300 px-3 text-sm font-semibold text-slate-900 focus:border-blue-600 focus:outline-hidden"
        />
      </div>

      <div>
        <label
          htmlFor="proj-material-select"
          className="block text-xs font-bold text-slate-700"
        >
          Material (izberi ali vpiši)
        </label>
        <select
          id="proj-material-select"
          value={
            MATERIALI_SL.includes(project.material) ? project.material : "__custom__"
          }
          onChange={(e) => {
            if (e.target.value !== "__custom__") {
              setProject((prev) => ({
                ...prev,
                material: e.target.value,
                updatedAt: new Date().toISOString(),
              }));
            }
          }}
          className="mt-1 min-h-[46px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm font-medium text-slate-900 focus:border-blue-600 focus:outline-hidden"
        >
          {MATERIALI_SL.map((mat) => (
            <option key={mat} value={mat}>
              {mat}
            </option>
          ))}
          <option value="__custom__">Poljuben material (vpiši spodaj)</option>
        </select>
        <input
          type="text"
          aria-label="Poljuben naziv materiala"
          value={project.material}
          onChange={(e) =>
            setProject((prev) => ({
              ...prev,
              material: e.target.value,
              updatedAt: new Date().toISOString(),
            }))
          }
          placeholder="Vpišite točen material..."
          className="mt-1.5 min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-medium text-slate-800 focus:border-blue-600 focus:bg-white focus:outline-hidden"
        />
      </div>

      <div className="grid grid-cols-2 gap-2">
        <div>
          <span className="block text-xs font-bold text-slate-700">
            Okvir lista
          </span>
          <div className="mt-1 grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1">
            {(["A4", "A3"] as SheetFormat[]).map((fmt) => (
              <button
                key={fmt}
                type="button"
                onClick={() =>
                  setProject((prev) => ({
                    ...prev,
                    sheetFormat: fmt,
                    updatedAt: new Date().toISOString(),
                  }))
                }
                className={`min-h-[42px] rounded-lg text-xs font-extrabold transition ${
                  project.sheetFormat === fmt
                    ? "bg-blue-700 text-white shadow-xs"
                    : "text-slate-700 hover:bg-slate-200"
                }`}
              >
                {fmt}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label
            htmlFor="proj-scale"
            className="block text-xs font-bold text-slate-700"
          >
            Merilo ({calc.sheet.scaleLabel})
          </label>
          <select
            id="proj-scale"
            value={project.scaleMode}
            onChange={(e) =>
              setProject((prev) => ({
                ...prev,
                scaleMode: e.target.value as ScaleMode,
                updatedAt: new Date().toISOString(),
              }))
            }
            className="mt-1 min-h-[48px] w-full rounded-xl border border-slate-300 bg-white px-2.5 text-xs font-bold text-slate-900 focus:border-blue-600 focus:outline-hidden"
          >
            {MERILA_MOZNOSTI.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div>
        <label
          htmlFor="proj-note"
          className="block text-xs font-bold text-slate-700"
        >
          Opomba za monterja v glavi risbe
        </label>
        <input
          id="proj-note"
          type="text"
          value={project.authorNote}
          onChange={(e) =>
            setProject((prev) => ({
              ...prev,
              authorNote: e.target.value,
              updatedAt: new Date().toISOString(),
            }))
          }
          className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-300 px-3 text-xs text-slate-800 focus:border-blue-600 focus:outline-hidden"
        />
      </div>

      <div className="flex items-center justify-between rounded-lg bg-slate-100 px-3 py-2 text-xs text-slate-600">
        <span>Datum risbe:</span>
        <strong className="text-slate-900">{formatSlDate(project.updatedAt)}</strong>
      </div>
    </div>
  );

  const renderExportGrid = () => (
    <div className="space-y-2.5 rounded-xl border border-slate-200 bg-white p-3 shadow-2xs">
      <div className="flex items-center justify-between">
        <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-600">
          Izvoz tehnične dokumentacije
        </h3>
        <span className="text-[11px] font-bold text-blue-700">
          Merilo {calc.sheet.scaleLabel} • {calc.sheet.format}
        </span>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => runExport("pdf")}
          disabled={exportBusy !== null}
          className="flex min-h-[52px] flex-col items-center justify-center rounded-xl bg-blue-700 px-3 py-2 text-white shadow-xs hover:bg-blue-800 disabled:opacity-50"
        >
          <span className="flex items-center gap-1.5 text-sm font-extrabold">
            <FileDown className="h-4 w-4" />
            <span>{exportBusy === "pdf" ? "Pripravljam..." : "Izvozi PDF"}</span>
          </span>
          <span className="text-[10px] text-blue-100">
            Točno merilo {calc.sheet.scaleLabel} + kosovnica
          </span>
        </button>

        <button
          type="button"
          onClick={() => runExport("dxf")}
          disabled={exportBusy !== null}
          className="flex min-h-[52px] flex-col items-center justify-center rounded-xl border border-slate-300 bg-slate-900 px-3 py-2 text-white hover:bg-slate-800 disabled:opacity-50"
        >
          <span className="flex items-center gap-1.5 text-sm font-extrabold">
            <Download className="h-4 w-4" />
            <span>Izvozi DXF</span>
          </span>
          <span className="text-[10px] text-slate-300">
            AutoCAD / CNC 1:1 v mm
          </span>
        </button>

        <button
          type="button"
          onClick={() => runExport("svg")}
          disabled={exportBusy !== null}
          className="flex min-h-[50px] flex-col items-center justify-center rounded-xl border border-slate-300 bg-white px-3 py-2 text-slate-900 hover:bg-slate-100 disabled:opacity-50"
        >
          <span className="text-sm font-extrabold">Izvozi SVG</span>
          <span className="text-[10px] text-slate-500">
            Vektorska risba ({calc.sheet.format})
          </span>
        </button>

        <button
          type="button"
          onClick={() => runExport("png")}
          disabled={exportBusy !== null}
          className="flex min-h-[50px] flex-col items-center justify-center rounded-xl border border-slate-300 bg-white px-3 py-2 text-slate-900 hover:bg-slate-100 disabled:opacity-50"
        >
          <span className="text-sm font-extrabold">
            {exportBusy === "png" ? "Izvažam..." : "Izvozi PNG"}
          </span>
          <span className="text-[10px] text-slate-500">Visoka ločljivost</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen w-full max-w-full flex-col overflow-x-hidden bg-slate-100 text-slate-900">
      {/* Zgornja blagovna in akcijska vrstica */}
      <header className="sticky top-0 z-30 border-b border-slate-800 bg-slate-900 text-white shadow-sm">
        <div className="mx-auto flex max-w-[1920px] flex-wrap items-center justify-between gap-2 px-3 py-2.5 sm:px-4">
          {/* Blagovna znamka Risba Studio • Made by Markec */}
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-600 text-white shadow-xs">
              <Compass className="h-6 w-6" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="truncate text-base font-extrabold tracking-tight sm:text-lg">
                  Risba Studio
                </h1>
                <span className="rounded-md bg-amber-400/20 px-2 py-0.5 text-[11px] font-bold text-amber-300 ring-1 ring-amber-400/30">
                  Made by Markec
                </span>
              </div>
              <p className="hidden text-xs text-slate-400 sm:block">
                Profesionalne 2D tehnične risbe in 3D sestavi v milimetrih
              </p>
            </div>
          </div>

          {/* Gumbi za shranjevanje, projekte in prijavo z e-pošto */}
          <div className="flex items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={handleSaveProject}
              disabled={saving}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-blue-600 px-3 py-2 text-xs font-extrabold text-white hover:bg-blue-500 sm:px-3.5 sm:text-sm"
            >
              <Save className="h-4 w-4 shrink-0" />
              <span>{saving ? "Shranjujem..." : "Shrani"}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setModalInitialTab("projekti");
                setModalOpen(true);
              }}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800 px-3 py-2 text-xs font-bold text-slate-100 hover:bg-slate-700 sm:px-3.5 sm:text-sm"
            >
              <FolderOpen className="h-4 w-4 shrink-0 text-blue-400" />
              <span>Projekti ({savedProjects.length})</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setModalInitialTab("prijava");
                setModalOpen(true);
              }}
              className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold sm:px-3.5 sm:text-sm ${
                user
                  ? "border-emerald-600/60 bg-emerald-950/60 text-emerald-300 hover:bg-emerald-900/60"
                  : "border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700"
              }`}
            >
              {user ? (
                <>
                  <UserCheck className="h-4 w-4 shrink-0 text-emerald-400" />
                  <span className="hidden max-w-[130px] truncate md:inline">
                    {user.email}
                  </span>
                  <span className="md:hidden">Oblak</span>
                </>
              ) : (
                <>
                  <Mail className="h-4 w-4 shrink-0 text-amber-400" />
                  <span>Prijava</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Vrstica s 7 predlogami — odzivna mreža z velikimi gumbi brez vodoravnega drsenja! */}
        <div className="border-t border-slate-800 bg-slate-950/90 px-2.5 py-2 sm:px-4">
          <div className="mx-auto grid max-w-[1920px] grid-cols-4 gap-1.5 sm:grid-cols-7">
            {PREDLOGE_SEZNAM.map((tpl) => {
              const Icon = getTemplateIcon(tpl.id);
              const active = project.templateId === tpl.id;
              return (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => handleTemplateSelect(tpl.id)}
                  className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl px-1 py-1.5 text-[13px] font-extrabold whitespace-nowrap transition sm:px-2 sm:text-sm ${
                    active
                      ? "bg-blue-600 text-white shadow-xs ring-1 ring-blue-400"
                      : "bg-slate-800/90 text-slate-300 hover:bg-slate-800 hover:text-white"
                  }`}
                >
                  <Icon className="hidden h-4 w-4 shrink-0 sm:block" />
                  <span>{tpl.name}</span>
                </button>
              );
            })}
          </div>
        </div>
      </header>

      {/* Obvestilna značka (Toast) */}
      {toast && (
        <div className="fixed right-3 bottom-4 left-3 z-40 mx-auto max-w-md rounded-xl border border-emerald-400/40 bg-slate-900 px-4 py-3 text-sm font-semibold text-white shadow-xl">
          <div className="flex items-center gap-2">
            <Check className="h-4 w-4 shrink-0 text-emerald-400" />
            <span>{toast}</span>
          </div>
        </div>
      )}

      {/* ================= MOBILNA POSTAVITEV (< 1024px, optimizirana za 360 px telefon) ================= */}
      <div className="flex flex-1 flex-col lg:hidden">
        {/* Pripet živi predogled 2D / 3D zgoraj — posodobi se TAKOJ ob vsakem vnosu mere! */}
        <div className="sticky top-[116px] z-20 border-b border-slate-300 bg-white shadow-sm">
          <div className="flex items-center justify-between gap-1.5 border-b border-slate-200 bg-slate-100 px-2.5 py-1.5">
            <div className="grid flex-1 grid-cols-2 gap-1 rounded-lg bg-slate-200/80 p-0.5">
              <button
                type="button"
                onClick={() => setMobilePreviewMode("2d")}
                className={`min-h-[38px] rounded-md text-xs font-extrabold transition ${
                  mobilePreviewMode === "2d"
                    ? "bg-white text-blue-700 shadow-2xs"
                    : "text-slate-700"
                }`}
              >
                2D Tehnična risba
              </button>
              <button
                type="button"
                onClick={() => setMobilePreviewMode("3d")}
                className={`min-h-[38px] rounded-md text-xs font-extrabold transition ${
                  mobilePreviewMode === "3d"
                    ? "bg-white text-blue-700 shadow-2xs"
                    : "text-slate-700"
                }`}
              >
                3D Predogled
              </button>
            </div>

            <button
              type="button"
              onClick={() => setMobilePreviewTall((v) => !v)}
              aria-label="Povečaj ali pomanjšaj višino predogleda"
              className="flex h-10 items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-bold text-slate-700"
            >
              {mobilePreviewTall ? (
                <>
                  <Minimize2 className="h-3.5 w-3.5" />
                  <span>Manjše</span>
                </>
              ) : (
                <>
                  <Maximize2 className="h-3.5 w-3.5" />
                  <span>Večje</span>
                </>
              )}
            </button>
          </div>

          <div className={mobilePreviewTall ? "h-[440px] w-full" : "h-[340px] w-full"}>
            {mobilePreviewMode === "2d" ? (
              <Drawing2DCanvas sheet={calc.sheet} compact />
            ) : (
              <Preview3DCanvas
                parts={calc.parts}
                dimensions={calc.sheet.views[0] ? project.dimensions : project.dimensions}
                materialName={project.material}
                compact
              />
            )}
          </div>
        </div>

        {/* Veliki preklopni gumbi sekcij za monterja na telefonu */}
        <div className="grid grid-cols-4 gap-1 border-b border-slate-200 bg-white p-2">
          <button
            type="button"
            onClick={() => setMobileSection("mere")}
            className={`flex min-h-[48px] flex-col items-center justify-center rounded-xl text-xs font-extrabold ${
              mobileSection === "mere"
                ? "bg-blue-700 text-white"
                : "bg-slate-100 text-slate-700"
            }`}
          >
            <Sliders className="mb-0.5 h-4 w-4" />
            <span>Mere</span>
          </button>
          <button
            type="button"
            onClick={() => setMobileSection("glava")}
            className={`flex min-h-[48px] flex-col items-center justify-center rounded-xl text-xs font-extrabold ${
              mobileSection === "glava"
                ? "bg-blue-700 text-white"
                : "bg-slate-100 text-slate-700"
            }`}
          >
            <FileText className="mb-0.5 h-4 w-4" />
            <span>Glava</span>
          </button>
          <button
            type="button"
            onClick={() => setMobileSection("kosovnica")}
            className={`flex min-h-[48px] flex-col items-center justify-center rounded-xl text-xs font-extrabold ${
              mobileSection === "kosovnica"
                ? "bg-blue-700 text-white"
                : "bg-slate-100 text-slate-700"
            }`}
          >
            <FileSpreadsheet className="mb-0.5 h-4 w-4" />
            <span>Kosovnica</span>
          </button>
          <button
            type="button"
            onClick={() => setMobileSection("izvoz")}
            className={`flex min-h-[48px] flex-col items-center justify-center rounded-xl text-xs font-extrabold ${
              mobileSection === "izvoz"
                ? "bg-blue-700 text-white"
                : "bg-slate-100 text-slate-700"
            }`}
          >
            <Download className="mb-0.5 h-4 w-4" />
            <span>Izvoz</span>
          </button>
        </div>

        {/* Mobilna vsebina izbrane sekcije */}
        <div className="flex-1 p-3">
          {mobileSection === "mere" && renderDimensionsForm()}
          {mobileSection === "glava" && renderTitleBlockForm()}
          {mobileSection === "kosovnica" && (
            <div className="-m-3">
              <BomCutListPanel calc={calc} onExportPdf={() => runExport("pdf")} />
            </div>
          )}
          {mobileSection === "izvoz" && renderExportGrid()}
        </div>
      </div>

      {/* ================= NAMIZNA CAD POSTAVITEV (>= 1024px) ================= */}
      <div className="mx-auto hidden w-full max-w-[1920px] flex-1 lg:grid lg:grid-cols-[390px_minmax(0,1fr)]">
        {/* Leva nadzorna plošča: Mere v mm + Glava risbe + Izvoz */}
        <aside className="flex max-h-[calc(100vh-112px)] flex-col gap-3.5 overflow-y-auto border-r border-slate-300 bg-slate-50 p-4">
          <div className="rounded-xl border border-blue-200 bg-blue-50/70 px-3.5 py-2.5">
            <div className="text-xs font-extrabold text-blue-900">
              Predloga: {activePreset.name}
            </div>
            <div className="text-xs text-blue-800/80">{activePreset.subtitle}</div>
          </div>

          {renderDimensionsForm()}
          {renderTitleBlockForm()}
          {renderExportGrid()}
        </aside>

        {/* Desni delovni prostor: 2D risba, 3D predogled, Vzporedni pogled 2D+3D, Kosovnica */}
        <main className="flex h-[calc(100vh-112px)] min-w-0 flex-col overflow-hidden bg-slate-200/60">
          {/* Preklopnik delovnih pogledov */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-300 bg-white px-4 py-2.5">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setDesktopTab("split")}
                className={`inline-flex min-h-[42px] items-center gap-2 rounded-xl px-3.5 py-1.5 text-sm font-bold transition ${
                  desktopTab === "split"
                    ? "bg-slate-900 text-white shadow-xs"
                    : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                }`}
              >
                <Columns2 className="h-4 w-4" />
                <span>Vzporedno 2D + 3D</span>
              </button>
              <button
                type="button"
                onClick={() => setDesktopTab("2d")}
                className={`inline-flex min-h-[42px] items-center gap-2 rounded-xl px-3.5 py-1.5 text-sm font-bold transition ${
                  desktopTab === "2d"
                    ? "bg-slate-900 text-white shadow-xs"
                    : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                }`}
              >
                <Compass className="h-4 w-4" />
                <span>2D Tehnična risba ({calc.sheet.format})</span>
              </button>
              <button
                type="button"
                onClick={() => setDesktopTab("3d")}
                className={`inline-flex min-h-[42px] items-center gap-2 rounded-xl px-3.5 py-1.5 text-sm font-bold transition ${
                  desktopTab === "3d"
                    ? "bg-slate-900 text-white shadow-xs"
                    : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                }`}
              >
                <Box className="h-4 w-4" />
                <span>3D Predogled</span>
              </button>
              <button
                type="button"
                onClick={() => setDesktopTab("kosovnica")}
                className={`inline-flex min-h-[42px] items-center gap-2 rounded-xl px-3.5 py-1.5 text-sm font-bold transition ${
                  desktopTab === "kosovnica"
                    ? "bg-slate-900 text-white shadow-xs"
                    : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                }`}
              >
                <FileSpreadsheet className="h-4 w-4" />
                <span>Kosovnica in rezalni seznam ({calc.summary.skupajDelov} kos)</span>
              </button>
            </div>

            {/* Hitri gumbi izvoza v zgornji vrstici */}
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => runExport("pdf")}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-blue-700 px-3 text-xs font-extrabold text-white hover:bg-blue-800"
              >
                <FileDown className="h-3.5 w-3.5" />
                <span>PDF ({calc.sheet.scaleLabel})</span>
              </button>
              <button
                type="button"
                onClick={() => runExport("svg")}
                className="min-h-[40px] rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-bold text-slate-800 hover:bg-slate-100"
              >
                SVG
              </button>
              <button
                type="button"
                onClick={() => runExport("dxf")}
                className="min-h-[40px] rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-bold text-slate-800 hover:bg-slate-100"
              >
                DXF
              </button>
              <button
                type="button"
                onClick={() => runExport("png")}
                className="min-h-[40px] rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-bold text-slate-800 hover:bg-slate-100"
              >
                PNG
              </button>
            </div>
          </div>

          {/* Glavno delovno polje */}
          <div className="min-h-0 flex-1 overflow-hidden">
            {desktopTab === "2d" && <Drawing2DCanvas sheet={calc.sheet} />}
            {desktopTab === "3d" && (
              <Preview3DCanvas
                parts={calc.parts}
                dimensions={project.dimensions}
                materialName={project.material}
              />
            )}
            {desktopTab === "split" && (
              <div className="grid h-full w-full grid-cols-2 divide-x divide-slate-300">
                <div className="min-h-0 min-w-0 overflow-hidden">
                  <Drawing2DCanvas sheet={calc.sheet} compact />
                </div>
                <div className="min-h-0 min-w-0 overflow-hidden">
                  <Preview3DCanvas
                    parts={calc.parts}
                    dimensions={project.dimensions}
                    materialName={project.material}
                    compact
                  />
                </div>
              </div>
            )}
            {desktopTab === "kosovnica" && (
              <BomCutListPanel calc={calc} onExportPdf={() => runExport("pdf")} />
            )}
          </div>
        </main>
      </div>

      {/* Noga s podpisom Made by Markec */}
      <footer className="border-t border-slate-300 bg-white px-4 py-2.5 text-xs text-slate-600">
        <div className="mx-auto flex max-w-[1920px] flex-wrap items-center justify-between gap-2">
          <div className="font-semibold text-slate-800">
            Risba Studio — Tehnične risbe 2D &amp; 3D v mm •{" "}
            <span className="text-blue-700 font-bold">Made by Markec</span>
          </div>
          <div className="text-slate-500">
            Tloris • Naris • Stranski ris • Prerez A–A • Kosovnica z rezalnim seznamom •
            PDF / SVG / DXF / PNG
          </div>
        </div>
      </footer>

      {/* Modalno okno za prijavo z e-pošto in sinhronizacijo projektov */}
      <AuthProjectsModal
        open={modalOpen}
        initialTab={modalInitialTab}
        onClose={() => setModalOpen(false)}
        user={user}
        projects={savedProjects}
        currentProjectId={project.id}
        lastSyncedAt={lastSyncedAt}
        syncing={syncing}
        onAuthSuccess={handleAuthSuccess}
        onLogout={handleLogout}
        onSelectProject={(proj) => {
          setRawInputs({});
          setDimMemory((m) => ({ ...m, [proj.templateId]: proj.dimensions }));
          setProject(proj);
          showToast(`Naložen projekt: ${proj.name}`);
        }}
        onCreateNewProject={() => {
          const fresh = createDefaultProject(project.templateId);
          setRawInputs({});
          setProject(fresh);
          showToast("Ustvarjen nov projekt.");
        }}
        onDeleteProject={handleDeleteProject}
        onSyncNow={fetchCloudProjects}
      />
    </div>
  );
}
