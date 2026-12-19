import { DimensionsMm, Part3D } from "./types";

// Stopnice kot posamezne elementi: stopnice (plošče), stopniška čela (čelne plošče),
// dve poševni stranski tetivi ter ograja ob obeh straneh (stebrički, zgornji ročaj, letve).
// Vse mere v mm. Koordinate: X = dolžina (tloris), Y = višina, Z = širina.
export function buildStairParts(d: DimensionsMm): Part3D[] {
  const parts: Part3D[] = [];
  const L = d.lengthMm;
  const W = d.widthMm;
  const H = d.heightMm;
  const T = Math.min(60, Math.max(20, d.thicknessMm)); // debelina nastopne plošče
  const sideT = 40; // debelina stranske tetive
  const nose = 25; // previs stopnice
  const riserT = 20; // debelina čela stopnice
  const stringerDepth = 110; // višina tetive pravokotno na naklon
  const railH = 900; // višina ograje nad nosniki
  const railT = 40; // debelina ročaja in stebričkov

  const n = Math.min(26, Math.max(2, Math.round(H / Math.max(130, d.spacingMm))));
  const rise = H / n;
  const run = L / n;
  const clearW = Math.max(200, W - 2 * sideT);
  const slopeRad = Math.atan2(H, L);
  const slopeDeg = (slopeRad * 180) / Math.PI;
  const slopeLen = Math.hypot(L, H);

  // 1) Stopnice (plošče) – vsaka stopnica je ločen element
  for (let s = 1; s <= n; s++) {
    const lx = run + nose;
    const cx = (s - 1) * run + lx / 2;
    parts.push({
      id: `stopnica-${s}`,
      partCode: "P-02",
      name: "Stopnica (nastopna plošča)",
      profileSpec: `Plošča ${Math.round(lx)}×${Math.round(T)} mm`,
      category: "plosca",
      cx,
      cy: s * rise - T / 2,
      cz: W / 2,
      lx,
      ly: T,
      lz: clearW,
      cutLengthMm: Math.round(clearW),
      cutWidthMm: Math.round(lx),
      thicknessMm: Math.round(T),
      cutAngleLeftDeg: 90,
      cutAngleRightDeg: 90,
      cutType: "ravni",
      colorTone: "plosca",
    });
  }

  // 2) Stopniška čela (vertikalne plošče pod vsako stopnico)
  for (let s = 1; s <= n; s++) {
    const y0 = (s - 1) * rise;
    const y1 = s * rise - T;
    const ly = Math.max(20, y1 - y0);
    parts.push({
      id: `celo-${s}`,
      partCode: "P-03",
      name: "Stopniško čelo",
      profileSpec: `Plošča ${Math.round(ly)}×${riserT} mm`,
      category: "plosca",
      cx: (s - 1) * run + riserT / 2,
      cy: (y0 + y1) / 2,
      cz: W / 2,
      lx: riserT,
      ly,
      lz: clearW,
      cutLengthMm: Math.round(clearW),
      cutWidthMm: Math.round(ly),
      thicknessMm: riserT,
      cutAngleLeftDeg: 90,
      cutAngleRightDeg: 90,
      cutType: "ravni",
      colorTone: "sekundarni",
    });
  }

  // 3) Dve poševni stranski tetivi (vsaka ob svojem robu), zgornji rob se dotika linije stopnic
  const stringerCx = L / 2 + (stringerDepth / 2) * Math.sin(slopeRad);
  const stringerCy = H / 2 - (stringerDepth / 2) * Math.cos(slopeRad);
  [sideT / 2, W - sideT / 2].forEach((cz, idx) => {
    parts.push({
      id: `tetiva-${idx}`,
      partCode: "P-01",
      name: "Stranska tetiva",
      profileSpec: `Tetiva ${stringerDepth}×${sideT} mm`,
      category: "nosilec",
      cx: stringerCx,
      cy: stringerCy,
      cz,
      lx: slopeLen,
      ly: stringerDepth,
      lz: sideT,
      rotZDeg: slopeDeg,
      cutLengthMm: Math.round(slopeLen),
      cutWidthMm: stringerDepth,
      thicknessMm: sideT,
      cutAngleLeftDeg: Math.round(slopeDeg),
      cutAngleRightDeg: Math.round(90 - slopeDeg),
      cutType: "posevni",
      colorTone: "primarni",
    });
  });

  // 4) Ograja ob obeh straneh: stebrički, zgornji ročaj in polnilne letve
  const posts = Math.max(2, Math.ceil(L / 1000) + 1);
  const baluster = Math.max(1, Math.floor(L / 150));
  [sideT / 2, W - sideT / 2].forEach((cz, side) => {
    // Stebrički na tetivi
    for (let i = 0; i < posts; i++) {
      const x = (i * L) / (posts - 1);
      const base = (x * H) / L;
      parts.push({
        id: `steber-${side}-${i}`,
        partCode: "P-04",
        name: "Ograjni steber",
        profileSpec: `Steber ${railT}×${railH} mm`,
        category: "profil",
        cx: Math.min(L, Math.max(0, x)),
        cy: base + railH / 2,
        cz,
        lx: railT,
        ly: railH,
        lz: railT,
        cutLengthMm: railH,
        cutWidthMm: railT,
        thicknessMm: railT,
        cutAngleLeftDeg: 90,
        cutAngleRightDeg: 90,
        cutType: "ravni",
        colorTone: "primarni",
      });
    }

    // Zgornji ročaj, vzporeden s stopnicami, na višini railH
    parts.push({
      id: `rocaj-${side}`,
      partCode: "P-05",
      name: "Zgornji ročaj ograje",
      profileSpec: `Ročaj ${railT}×${railT} mm`,
      category: "profil",
      cx: L / 2,
      cy: H / 2 + railH + railT / 2,
      cz,
      lx: slopeLen,
      ly: railT,
      lz: railT,
      rotZDeg: slopeDeg,
      cutLengthMm: Math.round(slopeLen),
      cutWidthMm: railT,
      thicknessMm: railT,
      cutAngleLeftDeg: Math.round(slopeDeg),
      cutAngleRightDeg: Math.round(90 - slopeDeg),
      cutType: "posevni",
      colorTone: "primarni",
    });

    // Polnilne letve med stebrički
    for (let j = 0; j < baluster; j++) {
      const x = ((j + 0.5) * L) / baluster;
      const base = (x * H) / L;
      parts.push({
        id: `letev-${side}-${j}`,
        partCode: "P-06",
        name: "Polnilna letev ograje",
        profileSpec: `Letev 16×${railH - railT} mm`,
        category: "polnilo",
        cx: x,
        cy: base + (railH - railT) / 2,
        cz,
        lx: 16,
        ly: railH - railT,
        lz: 16,
        cutLengthMm: railH - railT,
        cutWidthMm: 16,
        thicknessMm: 16,
        cutAngleLeftDeg: 90,
        cutAngleRightDeg: 90,
        cutType: "ravni",
        colorTone: "polnilo",
      });
    }
  });

  return parts;
}
