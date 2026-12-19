"use client";

import React, { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import {
  RotateCcw,
  ZoomIn,
  ZoomOut,
  Layers,
  Box,
} from "lucide-react";
import { DimensionsMm, Part3D } from "@/lib/types";
import { formatMmValue } from "@/lib/presets";

interface Preview3DCanvasProps {
  parts: Part3D[];
  dimensions: DimensionsMm;
  materialName: string;
  compact?: boolean;
}

function getMaterialPalette(materialName: string) {
  const lower = materialName.toLowerCase();
  if (lower.includes("macesen") || lower.includes("smreka")) {
    return {
      primarni: 0xc2854c,
      sekundarni: 0xa66e38,
      polnilo: 0xd49b63,
      plosca: 0xcf9155,
      roughness: 0.72,
      metalness: 0.08,
    };
  }
  if (lower.includes("hrast") && lower.includes("jeklo")) {
    return {
      primarni: 0x2b3442,
      sekundarni: 0x3b4759,
      polnilo: 0x475569,
      plosca: 0xb8834b,
      roughness: 0.5,
      metalness: 0.45,
    };
  }
  if (lower.includes("hrast")) {
    return {
      primarni: 0xb07c46,
      sekundarni: 0x966636,
      polnilo: 0xc49058,
      plosca: 0xba854d,
      roughness: 0.68,
      metalness: 0.06,
    };
  }
  if (lower.includes("iveral") || lower.includes("mdf")) {
    return {
      primarni: 0xe2e8f0,
      sekundarni: 0xcbd5e1,
      polnilo: 0xf1f5f9,
      plosca: 0xeaf0f6,
      roughness: 0.55,
      metalness: 0.05,
    };
  }
  if (lower.includes("inox") || lower.includes("aluminij")) {
    return {
      primarni: 0xbac4d1,
      sekundarni: 0x9aa6b8,
      polnilo: 0xcfd8e3,
      plosca: 0xaab6c6,
      roughness: 0.28,
      metalness: 0.78,
    };
  }
  // Privzeto: jeklo S235 / antracit kovinska konstrukcija
  return {
    primarni: 0x334155,
    sekundarni: 0x475569,
    polnilo: 0x64748b,
    plosca: 0x526277,
    roughness: 0.42,
    metalness: 0.62,
  };
}

export default function Preview3DCanvas({
  parts,
  dimensions,
  materialName,
  compact = false,
}: Preview3DCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const assemblyGroupRef = useRef<THREE.Group | null>(null);
  const gridGroupRef = useRef<THREE.Group | null>(null);

  const [exploded, setExploded] = useState(false);
  const [webglFallback, setWebglFallback] = useState(false);

  // Inicializacija Three.js scene in OrbitControls (enkrat ob priklopu)
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: false,
        powerPreference: "high-performance",
      });
    } catch {
      setWebglFallback(true);
      return;
    }

    const width = Math.max(200, container.clientWidth);
    const height = Math.max(180, container.clientHeight);

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.setClearColor(0xf1f5f9, 1);

    container.innerHTML = "";
    container.appendChild(renderer.domElement);
    renderer.domElement.style.touchAction = "none";

    const scene = new THREE.Scene();
    sceneRef.current = scene;

    const camera = new THREE.PerspectiveCamera(40, width / height, 10, 120000);
    camera.position.set(2800, 1900, 3100);
    cameraRef.current = camera;

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.enableZoom = true;
    controls.enableRotate = true;
    controls.enablePan = true;
    controls.minDistance = 200;
    controls.maxDistance = 45000;
    controls.touches = {
      ONE: THREE.TOUCH.ROTATE,
      TWO: THREE.TOUCH.DOLLY_PAN,
    };
    controlsRef.current = controls;

    // Delavniška studijska osvetlitev
    const hemiLight = new THREE.HemisphereLight(0xffffff, 0xcbd5e1, 1.15);
    hemiLight.position.set(0, 6000, 0);
    scene.add(hemiLight);

    const dirLight1 = new THREE.DirectionalLight(0xffffff, 1.1);
    dirLight1.position.set(3500, 5000, 4000);
    scene.add(dirLight1);

    const dirLight2 = new THREE.DirectionalLight(0xdbeafe, 0.55);
    dirLight2.position.set(-3500, 2200, -3000);
    scene.add(dirLight2);

    const gridGroup = new THREE.Group();
    scene.add(gridGroup);
    gridGroupRef.current = gridGroup;

    const assemblyGroup = new THREE.Group();
    scene.add(assemblyGroup);
    assemblyGroupRef.current = assemblyGroup;

    let animFrameId = 0;
    const animate = () => {
      animFrameId = requestAnimationFrame(animate);
      controls.update();
      renderer.render(scene, camera);
    };
    animate();

    const resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = Math.max(160, entry.contentRect.width);
        const h = Math.max(150, entry.contentRect.height);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
      }
    });
    resizeObserver.observe(container);

    return () => {
      cancelAnimationFrame(animFrameId);
      resizeObserver.disconnect();
      controls.dispose();
      renderer.dispose();
    };
  }, []);

  // Takojšnja posodobitev 3D modela ob vsaki spremembi mere, materiala ali predloge
  useEffect(() => {
    const group = assemblyGroupRef.current;
    const gridGroup = gridGroupRef.current;
    if (!group || !gridGroup) return;

    // Počistimo prejšnjo geometrijo
    while (group.children.length > 0) {
      const child = group.children.pop();
      if (child instanceof THREE.Mesh || child instanceof THREE.LineSegments) {
        child.geometry.dispose();
        if (Array.isArray(child.material)) {
          child.material.forEach((m) => m.dispose());
        } else {
          child.material.dispose();
        }
      }
    }
    while (gridGroup.children.length > 0) {
      const c = gridGroup.children.pop();
      if (c && "geometry" in c && c.geometry instanceof THREE.BufferGeometry) {
        c.geometry.dispose();
      }
    }

    const L = dimensions.lengthMm;
    const W = dimensions.widthMm;
    const H = dimensions.heightMm;
    const maxSpan = Math.max(L, W, H, 1000);

    // Talna milimetrska mreža prilagojena velikosti izdelka
    const gridSize = Math.ceil((maxSpan * 2.2) / 500) * 500;
    const divisions = Math.min(40, Math.max(10, Math.round(gridSize / 200)));
    const gridHelper = new THREE.GridHelper(gridSize, divisions, 0x94a3b8, 0xcbd5e1);
    gridHelper.position.set(0, -1, 0);
    gridGroup.add(gridHelper);

    const palette = getMaterialPalette(materialName);
    const edgeMaterial = new THREE.LineBasicMaterial({
      color: 0x0f172a,
      transparent: true,
      opacity: 0.72,
    });

    const centerX = L / 2;
    const centerY = H / 2;
    const centerZ = W / 2;
    const explodeFactor = exploded ? 0.24 : 0;

    for (const part of parts) {
      const geom = new THREE.BoxGeometry(
        Math.max(2, part.lx),
        Math.max(2, part.ly),
        Math.max(2, part.lz)
      );

      const isWoodPlank =
        materialName.toLowerCase().includes("hrast") && part.colorTone === "plosca";
      const meshMat = new THREE.MeshStandardMaterial({
        color: palette[part.colorTone],
        roughness: isWoodPlank ? 0.68 : palette.roughness,
        metalness: isWoodPlank ? 0.06 : palette.metalness,
      });

      const mesh = new THREE.Mesh(geom, meshMat);

      // Centriranje na (0, cy, 0), da stoji izdelek na tleh Y = 0
      const relX = part.cx - centerX;
      const relY = part.cy;
      const relZ = part.cz - centerZ;

      const exX = relX * explodeFactor;
      const exY = (part.cy - centerY) * explodeFactor + (exploded ? 60 : 0);
      const exZ = relZ * explodeFactor;

      mesh.position.set(relX + exX, relY + exY, relZ + exZ);

      if (part.rotXDeg) mesh.rotation.x = (part.rotXDeg * Math.PI) / 180;
      if (part.rotYDeg) mesh.rotation.y = (part.rotYDeg * Math.PI) / 180;
      if (part.rotZDeg) mesh.rotation.z = (part.rotZDeg * Math.PI) / 180;

      // CAD robne črte za jasen tehnični videz
      const edgesGeom = new THREE.EdgesGeometry(geom);
      const edgeLines = new THREE.LineSegments(edgesGeom, edgeMaterial);
      mesh.add(edgeLines);

      group.add(mesh);
    }

    // Posodobimo tarčo kamere na središče višine izdelka
    if (controlsRef.current) {
      controlsRef.current.target.set(0, H * 0.45, 0);
      controlsRef.current.update();
    }
  }, [parts, dimensions, materialName, exploded]);

  const setCameraPreset = (preset: "iso" | "front" | "top" | "side") => {
    const cam = cameraRef.current;
    const ctrl = controlsRef.current;
    if (!cam || !ctrl) return;

    const maxDim = Math.max(
      dimensions.lengthMm,
      dimensions.widthMm,
      dimensions.heightMm,
      600
    );
    const dist = maxDim * 1.85;
    const midY = dimensions.heightMm * 0.45;
    ctrl.target.set(0, midY, 0);

    if (preset === "iso") {
      cam.position.set(dist * 0.85, midY + dist * 0.65, dist * 0.95);
    } else if (preset === "front") {
      cam.position.set(0, midY, dist * 1.35);
    } else if (preset === "top") {
      cam.position.set(0, dist * 1.6, 1);
    } else {
      cam.position.set(dist * 1.35, midY, 0);
    }
    ctrl.update();
  };

  const handleZoomStep = (factor: number) => {
    const cam = cameraRef.current;
    const ctrl = controlsRef.current;
    if (!cam || !ctrl) return;
    const dir = new THREE.Vector3().subVectors(cam.position, ctrl.target);
    dir.multiplyScalar(factor);
    const len = dir.length();
    if (len >= 220 && len <= 42000) {
      cam.position.copy(ctrl.target).add(dir);
      ctrl.update();
    }
  };

  return (
    <div className="flex h-full w-full min-w-0 flex-col bg-slate-100">
      {/* Zgornja orodna vrstica 3D predogleda */}
      <div className="flex flex-wrap items-center justify-between gap-1.5 border-b border-slate-300 bg-white px-2.5 py-2">
        <div className="flex flex-wrap items-center gap-1">
          <button
            type="button"
            onClick={() => setCameraPreset("iso")}
            className="inline-flex min-h-[36px] items-center gap-1 rounded-md bg-blue-700 px-2.5 py-1 text-xs font-semibold text-white hover:bg-blue-800"
          >
            <Box className="h-3.5 w-3.5" />
            <span>Izometrija</span>
          </button>
          <button
            type="button"
            onClick={() => setCameraPreset("front")}
            className="min-h-[36px] rounded-md bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-200"
          >
            Spredaj
          </button>
          <button
            type="button"
            onClick={() => setCameraPreset("side")}
            className="min-h-[36px] rounded-md bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-200"
          >
            Stran
          </button>
          <button
            type="button"
            onClick={() => setCameraPreset("top")}
            className="min-h-[36px] rounded-md bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-200"
          >
            Tlorisno
          </button>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setExploded((e) => !e)}
            className={`inline-flex min-h-[36px] items-center gap-1 rounded-md border px-2.5 py-1 text-xs font-semibold ${
              exploded
                ? "border-amber-400 bg-amber-50 text-amber-900"
                : "border-slate-300 bg-white text-slate-700 hover:bg-slate-100"
            }`}
          >
            <Layers className="h-3.5 w-3.5" />
            <span>{compact ? "Razstavi" : "Razstavljen pogled"}</span>
          </button>

          <div className="flex items-center rounded-md border border-slate-300 bg-white">
            <button
              type="button"
              onClick={() => handleZoomStep(1.22)}
              aria-label="Oddalji 3D model"
              className="flex h-9 w-9 items-center justify-center text-slate-700 hover:bg-slate-100"
            >
              <ZoomOut className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => handleZoomStep(0.8)}
              aria-label="Približaj 3D model"
              className="flex h-9 w-9 items-center justify-center border-l border-slate-200 text-slate-700 hover:bg-slate-100"
            >
              <ZoomIn className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setCameraPreset("iso")}
              aria-label="Ponastavi 3D kamero"
              className="flex h-9 w-9 items-center justify-center border-l border-slate-200 text-slate-700 hover:bg-slate-100"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* 3D WebGL platno */}
      <div className="relative flex-1 min-h-[190px] w-full overflow-hidden">
        {webglFallback ? (
          <div className="flex h-full w-full flex-col items-center justify-center bg-slate-100 p-4 text-center">
            <p className="text-sm font-semibold text-slate-800">
              3D WebGL ni podprt v tem okolju — sestav ima {parts.length} elementov (
              {formatMmValue(dimensions.lengthMm)} × {formatMmValue(dimensions.widthMm)} ×{" "}
              {formatMmValue(dimensions.heightMm)} mm).
            </p>
          </div>
        ) : (
          <div ref={containerRef} className="h-full w-full cursor-grab active:cursor-grabbing" />
        )}

        {/* Navodilo za vrtenje z miško in prstom */}
        <div className="pointer-events-none absolute bottom-2 left-2 right-2 flex flex-wrap items-center justify-between gap-2">
          <span className="rounded-md bg-slate-900/80 px-2.5 py-1 text-[11px] font-medium text-white">
            Vrtenje: miška / 1 prst • Zoom: kolešček / 2 prsta
          </span>
          <span className="rounded-md bg-blue-900/85 px-2.5 py-1 text-[11px] font-semibold text-blue-100 tabular-nums">
            {formatMmValue(dimensions.lengthMm)} × {formatMmValue(dimensions.widthMm)} ×{" "}
            {formatMmValue(dimensions.heightMm)} mm ({parts.length} delov)
          </span>
        </div>
      </div>
    </div>
  );
}
