"use client";

import React, { useState } from "react";
import {
  X,
  Mail,
  Cloud,
  RefreshCw,
  FolderOpen,
  Trash2,
  LogOut,
  CheckCircle2,
  PlusCircle,
  KeyRound,
} from "lucide-react";
import { AuthUser, ProjectData } from "@/lib/types";
import { formatMmValue, formatSlDateTime, PREDLOGE } from "@/lib/presets";

interface AuthProjectsModalProps {
  open: boolean;
  initialTab: "projekti" | "prijava";
  onClose: () => void;
  user: AuthUser | null;
  projects: ProjectData[];
  currentProjectId: string;
  lastSyncedAt: string | null;
  syncing: boolean;
  onAuthSuccess: (user: AuthUser) => Promise<void>;
  onLogout: () => Promise<void>;
  onSelectProject: (proj: ProjectData) => void;
  onCreateNewProject: () => void;
  onDeleteProject: (id: string) => Promise<void>;
  onSyncNow: () => Promise<void>;
}

export default function AuthProjectsModal({
  open,
  initialTab,
  onClose,
  user,
  projects,
  currentProjectId,
  lastSyncedAt,
  syncing,
  onAuthSuccess,
  onLogout,
  onSelectProject,
  onCreateNewProject,
  onDeleteProject,
  onSyncNow,
}: AuthProjectsModalProps) {
  const [activeTab, setActiveTab] = useState<"projekti" | "prijava">(initialTab);
  const [authMethod, setAuthMethod] = useState<"password" | "code">("password");
  const [email, setEmail] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [password, setPassword] = useState("");
  const [codeSent, setCodeSent] = useState(false);
  const [codeInput, setCodeInput] = useState("");
  const [directCodeHint, setDirectCodeHint] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  React.useEffect(() => {
    if (open) {
      setActiveTab(initialTab);
      setErrorMsg(null);
      setInfoMsg(null);
    }
  }, [open, initialTab]);

  if (!open) return null;

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);
    setBusy(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "password",
          email,
          password,
          displayName,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Prijava ni uspela.");
      } else if (data.user) {
        await onAuthSuccess(data.user);
        setInfoMsg("Uspešno prijavljeni! Projekti so sinhronizirani med napravami.");
        setActiveTab("projekti");
      }
    } catch {
      setErrorMsg("Povezava s strežnikom ni uspela.");
    } finally {
      setBusy(false);
    }
  };

  const handleSendCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);
    setDirectCodeHint(null);
    setBusy(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "send-code",
          email,
          displayName,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Pošiljanje kode ni uspelo.");
      } else {
        setCodeSent(true);
        setInfoMsg(data.message || "Vnesite 6-mestno kodo.");
        if (data.directCode) {
          setDirectCodeHint(String(data.directCode));
          setCodeInput(String(data.directCode));
        }
      }
    } catch {
      setErrorMsg("Napaka pri zahtevi za kodo.");
    } finally {
      setBusy(false);
    }
  };

  const handleVerifyCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setBusy(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "verify-code",
          email,
          code: codeInput,
          displayName,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Neveljavna koda.");
      } else if (data.user) {
        await onAuthSuccess(data.user);
        setCodeSent(false);
        setDirectCodeHint(null);
        setActiveTab("projekti");
      }
    } catch {
      setErrorMsg("Napaka pri preverjanju kode.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/60 p-0 sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Projekti in prijava z e-pošto"
    >
      <div className="flex max-h-[92vh] w-full max-w-xl flex-col overflow-hidden rounded-t-2xl bg-white shadow-2xl sm:rounded-2xl">
        {/* Glava okna */}
        <div className="flex items-center justify-between border-b border-slate-200 bg-slate-900 px-4 py-3.5 text-white">
          <div className="flex items-center gap-2 min-w-0">
            <Cloud className="h-5 w-5 shrink-0 text-blue-400" />
            <h2 className="truncate text-base font-bold">
              Shranjeni projekti &amp; sinhronizacija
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

        {/* Zavihek preklop */}
        <div className="grid grid-cols-2 border-b border-slate-200 bg-slate-100 p-1.5 gap-1.5">
          <button
            type="button"
            onClick={() => setActiveTab("projekti")}
            className={`min-h-[44px] rounded-lg text-sm font-bold transition ${
              activeTab === "projekti"
                ? "bg-white text-blue-700 shadow-xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            Moji projekti ({projects.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("prijava")}
            className={`min-h-[44px] rounded-lg text-sm font-bold transition ${
              activeTab === "prijava"
                ? "bg-white text-blue-700 shadow-xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            {user ? "Račun & naprave" : "Prijava z e-pošto"}
          </button>
        </div>

        {/* Vsebina okna */}
        <div className="flex-1 overflow-y-auto p-4">
          {errorMsg && (
            <div className="mb-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-sm font-medium text-red-800">
              {errorMsg}
            </div>
          )}
          {infoMsg && (
            <div className="mb-3 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-sm font-medium text-emerald-800">
              {infoMsg}
            </div>
          )}

          {activeTab === "projekti" ? (
            <div className="space-y-3">
              {/* Status sinhronizacije */}
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3">
                <div className="text-xs text-slate-600">
                  {user ? (
                    <>
                      <div className="flex items-center gap-1.5 font-bold text-emerald-700">
                        <CheckCircle2 className="h-4 w-4" />
                        <span>Prijavljeni kot {user.email}</span>
                      </div>
                      <div className="mt-0.5 text-slate-500">
                        {lastSyncedAt
                          ? `Zadnja sinhronizacija: ${formatSlDateTime(lastSyncedAt)}`
                          : "Sinhronizacija med telefonom in računalnikom je aktivna."}
                      </div>
                    </>
                  ) : (
                    <div>
                      <strong className="text-slate-800">Lokalni način na tej napravi.</strong>{" "}
                      Za sinhronizacijo med telefonom in računalnikom se prijavite z e-pošto.
                    </div>
                  )}
                </div>

                {user ? (
                  <button
                    type="button"
                    onClick={onSyncNow}
                    disabled={syncing}
                    className="inline-flex min-h-[42px] items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-bold text-blue-800 hover:bg-blue-100 disabled:opacity-50"
                  >
                    <RefreshCw
                      className={`h-3.5 w-3.5 ${syncing ? "animate-spin" : ""}`}
                    />
                    <span>{syncing ? "Sinhroniziram..." : "Sinhroniziraj zdaj"}</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setActiveTab("prijava")}
                    className="inline-flex min-h-[42px] items-center gap-1.5 rounded-lg bg-blue-700 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-blue-800"
                  >
                    <Mail className="h-3.5 w-3.5" />
                    <span>Prijava z e-pošto</span>
                  </button>
                )}
              </div>

              <button
                type="button"
                onClick={() => {
                  onCreateNewProject();
                  onClose();
                }}
                className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl border-2 border-dashed border-blue-300 bg-blue-50/50 px-4 py-2.5 text-sm font-bold text-blue-800 hover:bg-blue-50"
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
          ) : user ? (
            <div className="space-y-4">
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4">
                <div className="text-xs font-bold uppercase tracking-wider text-emerald-700">
                  Aktiven račun v oblaku
                </div>
                <div className="mt-1 text-base font-bold text-slate-900">
                  {user.displayName}
                </div>
                <div className="text-sm text-slate-700">{user.email}</div>
                <p className="mt-2 text-xs text-slate-600">
                  Vsi shranjeni projekti se samodejno prenesejo, ko se z istim e-poštnim
                  naslovom prijavite na telefonu v delavnici ali na pisarniškem računalniku.
                </p>
              </div>

              <button
                type="button"
                onClick={onLogout}
                className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-bold text-slate-700 hover:bg-slate-100"
              >
                <LogOut className="h-4 w-4" />
                <span>Odjava iz računa</span>
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              <p className="text-xs text-slate-600">
                Vpišite svoj e-poštni naslov za shranjevanje v oblak in sinhronizacijo risb
                med telefonom na terenu ter računalnikom v pisarni. Če računa še nimate, se
                ustvari samodejno.
              </p>

              <div className="grid grid-cols-2 gap-1.5 rounded-lg bg-slate-100 p-1">
                <button
                  type="button"
                  onClick={() => {
                    setAuthMethod("password");
                    setErrorMsg(null);
                  }}
                  className={`min-h-[40px] rounded-md text-xs font-bold ${
                    authMethod === "password"
                      ? "bg-white text-slate-900 shadow-xs"
                      : "text-slate-600"
                  }`}
                >
                  E-pošta + geslo
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAuthMethod("code");
                    setErrorMsg(null);
                  }}
                  className={`min-h-[40px] rounded-md text-xs font-bold ${
                    authMethod === "code"
                      ? "bg-white text-slate-900 shadow-xs"
                      : "text-slate-600"
                  }`}
                >
                  Hitra 6-mestna koda
                </button>
              </div>

              {authMethod === "password" ? (
                <form onSubmit={handlePasswordSubmit} className="space-y-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700">
                      E-poštni naslov *
                    </label>
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="ime.priimek@delavnica.si"
                      className="mt-1 min-h-[48px] w-full rounded-xl border border-slate-300 px-3.5 text-base text-slate-900 focus:border-blue-600 focus:outline-hidden"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700">
                      Geslo ali PIN (vsaj 4 znaki) *
                    </label>
                    <input
                      type="password"
                      required
                      minLength={4}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••"
                      className="mt-1 min-h-[48px] w-full rounded-xl border border-slate-300 px-3.5 text-base text-slate-900 focus:border-blue-600 focus:outline-hidden"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700">
                      Ime monterja / delavnice (neobvezno)
                    </label>
                    <input
                      type="text"
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      placeholder="npr. Kovinarstvo Novak"
                      className="mt-1 min-h-[48px] w-full rounded-xl border border-slate-300 px-3.5 text-base text-slate-900 focus:border-blue-600 focus:outline-hidden"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={busy}
                    className="flex min-h-[50px] w-full items-center justify-center gap-2 rounded-xl bg-blue-700 px-4 text-base font-bold text-white shadow-sm hover:bg-blue-800 disabled:opacity-50"
                  >
                    <Mail className="h-5 w-5" />
                    <span>
                      {busy ? "Prijavljam..." : "Prijava in sinhronizacija"}
                    </span>
                  </button>
                </form>
              ) : !codeSent ? (
                <form onSubmit={handleSendCode} className="space-y-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700">
                      E-poštni naslov *
                    </label>
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="monter@delavnica.si"
                      className="mt-1 min-h-[48px] w-full rounded-xl border border-slate-300 px-3.5 text-base text-slate-900 focus:border-blue-600 focus:outline-hidden"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={busy}
                    className="flex min-h-[50px] w-full items-center justify-center gap-2 rounded-xl bg-blue-700 px-4 text-base font-bold text-white shadow-sm hover:bg-blue-800 disabled:opacity-50"
                  >
                    <KeyRound className="h-5 w-5" />
                    <span>{busy ? "Generiram kodo..." : "Pošlji 6-mestno kodo"}</span>
                  </button>
                </form>
              ) : (
                <form onSubmit={handleVerifyCode} className="space-y-3">
                  {directCodeHint && (
                    <div className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs text-amber-950">
                      Hitra potrditvena koda za <strong>{email}</strong>:{" "}
                      <span className="font-mono text-base font-extrabold tracking-widest">
                        {directCodeHint}
                      </span>
                    </div>
                  )}
                  <div>
                    <label className="block text-xs font-bold text-slate-700">
                      6-mestna prijavna koda *
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      pattern="\d{6}"
                      maxLength={6}
                      required
                      value={codeInput}
                      onChange={(e) => setCodeInput(e.target.value)}
                      placeholder="123456"
                      className="mt-1 min-h-[50px] w-full rounded-xl border border-slate-300 px-3.5 text-center font-mono text-xl font-bold tracking-widest text-slate-900 focus:border-blue-600 focus:outline-hidden"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={busy}
                    className="flex min-h-[50px] w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 text-base font-bold text-white shadow-sm hover:bg-emerald-700 disabled:opacity-50"
                  >
                    <CheckCircle2 className="h-5 w-5" />
                    <span>{busy ? "Preverjam..." : "Potrdi kodo in vstopi"}</span>
                  </button>
                </form>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
