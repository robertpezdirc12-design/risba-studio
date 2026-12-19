import { formatMmValue, formatSlDate, PREDLOGE } from "./presets";
import {
  AngleAnnotation2D,
  BomItem,
  CadComputationResult,
  DimensionAnnotation2D,
  DimensionsMm,
  Line2D,
  Part3D,
  ProjectData,
  Rect2D,
  TechnicalSheetData,
  View2DData,
} from "./types";

function clampSafe(val: number, min: number, max: number, fallback: number): number {
  if (!Number.isFinite(val)) return fallback;
  return Math.min(max, Math.max(min, val));
}

export function sanitizeDimensions(
  raw: DimensionsMm,
  templateId: ProjectData["templateId"]
): DimensionsMm {
  const preset = PREDLOGE[templateId] ?? PREDLOGE.ograja;
  const def = preset.defaultDimensions;
  return {
    lengthMm: clampSafe(raw.lengthMm, 120, 15000, def.lengthMm),
    widthMm: clampSafe(raw.widthMm, 15, 10000, def.widthMm),
    heightMm: clampSafe(raw.heightMm, 100, 8000, def.heightMm),
    thicknessMm: clampSafe(raw.thicknessMm, 4, 300, def.thicknessMm),
    spacingMm: clampSafe(raw.spacingMm, 25, 3000, def.spacingMm),
    angleDeg: clampSafe(raw.angleDeg, 15, 90, def.angleDeg),
  };
}

function generatePartsForTemplate(
  templateId: ProjectData["templateId"],
  d: DimensionsMm
): Part3D[] {
  const parts: Part3D[] = [];
  const L = d.lengthMm;
  const W = d.widthMm;
  const H = d.heightMm;
  const T = d.thicknessMm;
  const S = d.spacingMm;
  const A = d.angleDeg;

  if (templateId === "ograja") {
    const postW = Math.max(30, W);
    const picketW = Math.min(postW, Math.max(10, T));
    const railH = Math.max(20, Math.min(postW, T * 1.5));
    const basePlateH = 8;
    const basePlateSize = postW + 40;
    const bottomGap = Math.min(120, Math.max(50, Math.round(H * 0.08)));

    // Stebrički (končna + vmesni, če je L > 1800 mm)
    const numSpans = Math.max(1, Math.ceil(L / 1800));
    const numPosts = numSpans + 1;
    const postCenterSpan = (L - postW) / numSpans;

    for (let i = 0; i < numPosts; i++) {
      const cx = postW / 2 + i * postCenterSpan;
      // Talna pritrdilna peta
      parts.push({
        id: `peta-${i}`,
        partCode: "P-01",
        name: "Talna pritrdilna plošča",
        profileSpec: `Plošča ${Math.round(basePlateSize)}×${Math.round(basePlateSize)}×${basePlateH} mm`,
        category: "plosca",
        cx,
        cy: basePlateH / 2,
        cz: W / 2,
        lx: basePlateSize,
        ly: basePlateH,
        lz: Math.min(basePlateSize, W + 40),
        cutLengthMm: Math.round(basePlateSize),
        cutWidthMm: Math.round(Math.min(basePlateSize, W + 40)),
        thicknessMm: basePlateH,
        cutAngleLeftDeg: 90,
        cutAngleRightDeg: 90,
        cutType: "ravni",
        colorTone: "sekundarni",
      });

      // Pokončni stebriček
      const postHeight = H - railH - basePlateH;
      parts.push({
        id: `stebricek-${i}`,
        partCode: "P-02",
        name: "Pokončni stebriček ograje",
        profileSpec: `Cev ${Math.round(postW)}×${Math.round(W)} mm`,
        category: "profil",
        cx,
        cy: basePlateH + postHeight / 2,
        cz: W / 2,
        lx: postW,
        ly: postHeight,
        lz: W,
        cutLengthMm: Math.round(postHeight),
        cutWidthMm: Math.round(postW),
        thicknessMm: Math.round(W),
        cutAngleLeftDeg: 90,
        cutAngleRightDeg: 90,
        cutType: "ravni",
        colorTone: "primarni",
      });
    }

    // Zgornji ročaj po celotni dolžini
    const isMiter = A < 88;
    parts.push({
      id: "zgornji-rocaj",
      partCode: "P-03",
      name: "Zgornji zaključni ročaj",
      profileSpec: `Profil ${Math.round(postW)}×${Math.round(railH)} mm`,
      category: "profil",
      cx: L / 2,
      cy: H - railH / 2,
      cz: W / 2,
      lx: L,
      ly: railH,
      lz: W,
      cutLengthMm: Math.round(L),
      cutWidthMm: Math.round(W),
      thicknessMm: Math.round(railH),
      cutAngleLeftDeg: isMiter ? Math.round(A) : 90,
      cutAngleRightDeg: isMiter ? Math.round(A) : 90,
      cutType: isMiter ? "zajera" : "ravni",
      colorTone: "primarni",
    });

    // Spodnja in zgornja notranja prečka med stebrički ter polnilne letve
    const innerPicketHeight = Math.max(100, H - railH - bottomGap - railH * 2);
    for (let spanIdx = 0; spanIdx < numSpans; spanIdx++) {
      const leftPostRight = postW + spanIdx * postCenterSpan;
      const rightPostLeft = (spanIdx + 1) * postCenterSpan;
      const clearSpan = Math.max(40, rightPostLeft - leftPostRight);
      const spanCenterX = leftPostRight + clearSpan / 2;

      // Spodnja prečka polja — profil usklajen z rezalno širino in debelino (33×24 mm pri privzetih merah)
      parts.push({
        id: `spodnja-precka-${spanIdx}`,
        partCode: "P-04",
        name: "Vodoravna nosilna prečka",
        profileSpec: `Profil ${Math.round(Math.max(16, W * 0.65))}×${Math.round(railH * 0.8)} mm`,
        category: "profil",
        cx: spanCenterX,
        cy: bottomGap + (railH * 0.8) / 2,
        cz: W / 2,
        lx: clearSpan,
        ly: railH * 0.8,
        lz: Math.max(16, W * 0.65),
        cutLengthMm: Math.round(clearSpan),
        cutWidthMm: Math.round(Math.max(16, W * 0.65)),
        thicknessMm: Math.round(railH * 0.8),
        cutAngleLeftDeg: 90,
        cutAngleRightDeg: 90,
        cutType: "ravni",
        colorTone: "sekundarni",
      });

      // Zgornja vmesna prečka polja — profil usklajen z rezalno širino in debelino
      parts.push({
        id: `zgornja-precka-${spanIdx}`,
        partCode: "P-04",
        name: "Vodoravna nosilna prečka",
        profileSpec: `Profil ${Math.round(Math.max(16, W * 0.65))}×${Math.round(railH * 0.8)} mm`,
        category: "profil",
        cx: spanCenterX,
        cy: H - railH - (railH * 0.8) / 2 - 20,
        cz: W / 2,
        lx: clearSpan,
        ly: railH * 0.8,
        lz: Math.max(16, W * 0.65),
        cutLengthMm: Math.round(clearSpan),
        cutWidthMm: Math.round(Math.max(16, W * 0.65)),
        thicknessMm: Math.round(railH * 0.8),
        cutAngleLeftDeg: 90,
        cutAngleRightDeg: 90,
        cutType: "ravni",
        colorTone: "sekundarni",
      });

      // Polnilne navpične letve
      const stepPitch = Math.max(picketW + 25, S + picketW);
      const countPickets = Math.max(1, Math.min(60, Math.floor((clearSpan - S) / stepPitch) + 1));
      const actualGap = (clearSpan - countPickets * picketW) / (countPickets + 1);
      const picketTopY = H - railH - railH * 0.8 - 20;
      const picketBottomY = bottomGap + railH * 0.8;
      const picketLen = Math.max(80, picketTopY - picketBottomY);

      for (let p = 0; p < countPickets; p++) {
        const px = leftPostRight + actualGap + picketW / 2 + p * (picketW + actualGap);
        parts.push({
          id: `letev-${spanIdx}-${p}`,
          partCode: "P-05",
          name: "Polnilna pokončna letev",
          profileSpec: `Letev / cev ${Math.round(picketW)}×${Math.round(Math.max(12, Math.min(W * 0.55, picketW)))} mm`,
          category: "polnilo",
          cx: px,
          cy: picketBottomY + picketLen / 2,
          cz: W / 2,
          lx: picketW,
          ly: picketLen,
          lz: Math.max(12, Math.min(W * 0.55, picketW)),
          cutLengthMm: Math.round(picketLen),
          cutWidthMm: Math.round(picketW),
          thicknessMm: Math.round(Math.max(12, Math.min(W * 0.55, picketW))),
          cutAngleLeftDeg: 90,
          cutAngleRightDeg: 90,
          cutType: "ravni",
          colorTone: "polnilo",
        });
      }
      void innerPicketHeight;
    }
  } else if (templateId === "terasa") {
    const deckThick = Math.min(60, Math.max(18, T));
    const joistH = Math.min(220, Math.max(60, Math.round((H - deckThick) * 0.45)));
    const joistW = Math.max(45, Math.round(deckThick * 1.8));
    const postH = Math.max(40, H - deckThick - joistH);
    const postSize = Math.max(70, joistW * 1.5);
    const miterRim = A < 88;

    // Obodni vzdolžni nosilci (spredaj in zadaj)
    [joistW / 2, W - joistW / 2].forEach((cz, idx) => {
      parts.push({
        id: `venec-dolzina-${idx}`,
        partCode: "P-01",
        name: "Vzdolžni obodni nosilec",
        profileSpec: `Nosilec ${Math.round(joistW)}×${Math.round(joistH)} mm`,
        category: "nosilec",
        cx: L / 2,
        cy: postH + joistH / 2,
        cz,
        lx: L,
        ly: joistH,
        lz: joistW,
        cutLengthMm: Math.round(L),
        cutWidthMm: Math.round(joistH),
        thicknessMm: Math.round(joistW),
        cutAngleLeftDeg: miterRim ? Math.round(A) : 90,
        cutAngleRightDeg: miterRim ? Math.round(A) : 90,
        cutType: miterRim ? "zajera" : "ravni",
        colorTone: "primarni",
      });
    });

    // Prečne lege na izbranem osnem razmiku S
    const joistCount = Math.max(2, Math.min(35, Math.ceil(L / Math.max(220, S)) + 1));
    const joistSpacing = (L - joistW) / (joistCount - 1);
    const innerJoistLen = Math.max(100, W - 2 * joistW);
    for (let i = 0; i < joistCount; i++) {
      const cx = joistW / 2 + i * joistSpacing;
      parts.push({
        id: `lega-${i}`,
        partCode: "P-02",
        name: "Prečna podkonstrukcijska lega",
        profileSpec: `Lega ${Math.round(joistW)}×${Math.round(joistH)} mm`,
        category: "nosilec",
        cx,
        cy: postH + joistH / 2,
        cz: W / 2,
        lx: joistW,
        ly: joistH,
        lz: innerJoistLen,
        cutLengthMm: Math.round(innerJoistLen),
        cutWidthMm: Math.round(joistH),
        thicknessMm: Math.round(joistW),
        cutAngleLeftDeg: 90,
        cutAngleRightDeg: 90,
        cutType: "ravni",
        colorTone: "sekundarni",
      });
    }

    // Podporni stebrički pod obodom
    if (postH >= 35) {
      const colsX = Math.max(2, Math.ceil(L / 1800) + 1);
      const colsZ = W > 1800 ? 3 : 2;
      for (let ix = 0; ix < colsX; ix++) {
        const cx = postSize / 2 + ix * ((L - postSize) / (colsX - 1));
        for (let iz = 0; iz < colsZ; iz++) {
          const cz = postSize / 2 + iz * ((W - postSize) / (colsZ - 1));
          parts.push({
            id: `steber-terase-${ix}-${iz}`,
            partCode: "P-03",
            name: "Podporni stebriček terase",
            profileSpec: `Steber ${Math.round(postSize)}×${Math.round(postSize)} mm`,
            category: "profil",
            cx,
            cy: postH / 2,
            cz,
            lx: postSize,
            ly: postH,
            lz: postSize,
            cutLengthMm: Math.round(postH),
            cutWidthMm: Math.round(postSize),
            thicknessMm: Math.round(postSize),
            cutAngleLeftDeg: 90,
            cutAngleRightDeg: 90,
            cutType: "ravni",
            colorTone: "primarni",
          });
        }
      }
    }

    // Terasne podnice (deske po dolžini L, širina deske ~140 mm, dilatacija 6 mm)
    const boardWidth = 140;
    const gap = 6;
    const boardCount = Math.max(2, Math.min(45, Math.floor((W + gap) / (boardWidth + gap))));
    const actualBoardW = (W - (boardCount - 1) * gap) / boardCount;
    for (let b = 0; b < boardCount; b++) {
      const cz = actualBoardW / 2 + b * (actualBoardW + gap);
      parts.push({
        id: `podnica-${b}`,
        partCode: "P-04",
        name: "Terasna pohodna podnica",
        profileSpec: `Podnica ${Math.round(actualBoardW)}×${Math.round(deckThick)} mm`,
        category: "plosca",
        cx: L / 2,
        cy: H - deckThick / 2,
        cz,
        lx: L,
        ly: deckThick,
        lz: actualBoardW,
        cutLengthMm: Math.round(L),
        cutWidthMm: Math.round(actualBoardW),
        thicknessMm: Math.round(deckThick),
        cutAngleLeftDeg: 90,
        cutAngleRightDeg: 90,
        cutType: "ravni",
        colorTone: "plosca",
      });
    }
  } else if (templateId === "stopnice") {
    // Odprta konstrukcija: ozki tetivi pod stopnicami (ne poln klin), posamezne plošče + ograja ob strani
    const stringerThick = Math.max(30, Math.round(T * 0.9));
    const stringerDepth = 120;
    const stepCount = Math.max(2, Math.min(26, Math.round(H / Math.max(130, S))));
    const actualRise = H / stepCount;
    const treadRun = L / stepCount;
    const treadDepth = Math.max(180, treadRun - 2); // posamezne plošče z 2 mm dilatacijo (ločene, ne poln klin)
    const slopeRad = Math.atan2(H, L);
    const slopeDeg = Math.round((slopeRad * 180) / Math.PI);
    const stringerLen = Math.hypot(L, H);

    // Dve stranski poševni tetivi (ozki, pod stopnicami — odprti prerez)
    [stringerThick / 2, W - stringerThick / 2].forEach((cz, idx) => {
      parts.push({
        id: `tetiva-${idx}`,
        partCode: "P-01",
        name: "Stranska stopniščna tetiva",
        profileSpec: `Nosilec ${Math.round(stringerDepth)}×${Math.round(stringerThick)} mm`,
        category: "nosilec",
        cx: L / 2,
        // Tetiva pod stopnicami: vrh tetive pod spodnjo stranjo nastopov (odprti videz, ne poln klin)
        cy: Math.max(stringerDepth / 2 + 10, H / 2 - actualRise * 0.4 - stringerDepth * 0.35),
        cz,
        lx: stringerLen,
        ly: stringerDepth,
        lz: stringerThick,
        rotZDeg: slopeDeg,
        cutLengthMm: Math.round(stringerLen),
        cutWidthMm: Math.round(stringerDepth),
        thicknessMm: Math.round(stringerThick),
        cutAngleLeftDeg: slopeDeg,
        cutAngleRightDeg: 90 - slopeDeg,
        cutType: "posevni",
        colorTone: "primarni",
      });
    });

    // Nastopne ploskve kot posamezne plošče (ločene, z dilatacijo) med tetivama
    const clearWidth = Math.max(200, W - 2 * stringerThick);
    for (let s = 1; s <= stepCount; s++) {
      const topY = s * actualRise;
      const cx = (s - 0.5) * treadRun;
      parts.push({
        id: `nastop-${s}`,
        partCode: "P-02",
        name: "Pohodna nastopna ploskev",
        profileSpec: `Plošča ${Math.round(treadDepth)}×${Math.round(T)} mm`,
        category: "plosca",
        cx,
        cy: topY - T / 2,
        cz: W / 2,
        lx: treadDepth,
        ly: T,
        lz: clearWidth,
        cutLengthMm: Math.round(clearWidth),
        cutWidthMm: Math.round(treadDepth),
        thicknessMm: Math.round(T),
        cutAngleLeftDeg: 90,
        cutAngleRightDeg: 90,
        cutType: "ravni",
        colorTone: "plosca",
      });

      // Nosilni kotnik pod vsako stopnico
      parts.push({
        id: `nosilec-stopnice-${s}`,
        partCode: "P-03",
        name: "Podporna prečka stopnice",
        profileSpec: `Profil 40×40 mm`,
        category: "profil",
        cx,
        cy: Math.max(20, topY - T - 20),
        cz: W / 2,
        lx: 40,
        ly: 40,
        lz: clearWidth,
        cutLengthMm: Math.round(clearWidth),
        cutWidthMm: 40,
        thicknessMm: 40,
        cutAngleLeftDeg: 90,
        cutAngleRightDeg: 90,
        cutType: "ravni",
        colorTone: "sekundarni",
      });
    }

    // Ograja ob strani (desna stran): poševni ročaj + pokončne palice + stebrička
    const railZ = Math.max(60, W - 45);
    const railHeight = 900;
    // Poševni ročaj ograje (vzporedno s stopnicami, 900 mm nad nosnicami)
    parts.push({
      id: "rocaj-ograje",
      partCode: "P-04",
      name: "Poševni ročaj ograje",
      profileSpec: `Profil 50×35 mm`,
      category: "profil",
      cx: L / 2,
      cy: H / 2 + railHeight,
      cz: railZ,
      lx: stringerLen,
      ly: 35,
      lz: 50,
      rotZDeg: slopeDeg,
      cutLengthMm: Math.round(stringerLen),
      cutWidthMm: 50,
      thicknessMm: 35,
      cutAngleLeftDeg: slopeDeg,
      cutAngleRightDeg: 90 - slopeDeg,
      cutType: "posevni",
      colorTone: "primarni",
    });

    // Pokončne palice ograje (od vsake stopnice do ročaja)
    for (let s = 1; s <= stepCount; s++) {
      const topY = s * actualRise;
      const cx = (s - 0.5) * treadRun;
      parts.push({
        id: `palica-ograje-${s}`,
        partCode: "P-05",
        name: "Pokončna palica ograje",
        profileSpec: `Profil 20×20 mm`,
        category: "polnilo",
        cx,
        cy: topY + railHeight / 2,
        cz: railZ,
        lx: 20,
        ly: railHeight,
        lz: 20,
        cutLengthMm: railHeight,
        cutWidthMm: 20,
        thicknessMm: 20,
        cutAngleLeftDeg: 90,
        cutAngleRightDeg: 90,
        cutType: "ravni",
        colorTone: "polnilo",
      });
    }

    // Spodnji in zgornji stebriček ograje
    parts.push({
      id: "stebricek-ograje-spodaj",
      partCode: "P-06",
      name: "Stebriček ograje",
      profileSpec: `Profil 50×50 mm`,
      category: "profil",
      cx: 25,
      cy: 475,
      cz: railZ,
      lx: 50,
      ly: 950,
      lz: 50,
      cutLengthMm: 950,
      cutWidthMm: 50,
      thicknessMm: 50,
      cutAngleLeftDeg: 90,
      cutAngleRightDeg: 90,
      cutType: "ravni",
      colorTone: "primarni",
    });
    parts.push({
      id: "stebricek-ograje-zgoraj",
      partCode: "P-06",
      name: "Stebriček ograje",
      profileSpec: `Profil 50×50 mm`,
      category: "profil",
      cx: Math.max(25, L - 25),
      cy: H + 475,
      cz: railZ,
      lx: 50,
      ly: 950,
      lz: 50,
      cutLengthMm: 950,
      cutWidthMm: 50,
      thicknessMm: 50,
      cutAngleLeftDeg: 90,
      cutAngleRightDeg: 90,
      cutType: "ravni",
      colorTone: "primarni",
    });
  } else if (templateId === "miza") {
    const topThick = Math.min(80, Math.max(18, T));
    const legSize = Math.max(40, Math.min(100, Math.round(T * 1.4)));
    const overhangX = Math.min(80, Math.round(L * 0.04));
    const overhangZ = Math.min(60, Math.round(W * 0.04));
    const legHeight = Math.max(200, H - topThick);
    const frameH = Math.max(35, Math.round(legSize * 0.9));
    const stretcherY = Math.min(legHeight - frameH - 40, Math.max(60, S));
    const isMiter = A <= 60;

    // Mizna plošča
    parts.push({
      id: "mizna-plosca",
      partCode: "P-01",
      name: "Mizna plošča",
      profileSpec: `Plošča d=${Math.round(topThick)} mm`,
      category: "plosca",
      cx: L / 2,
      cy: H - topThick / 2,
      cz: W / 2,
      lx: L,
      ly: topThick,
      lz: W,
      cutLengthMm: Math.round(L),
      cutWidthMm: Math.round(W),
      thicknessMm: Math.round(topThick),
      cutAngleLeftDeg: 90,
      cutAngleRightDeg: 90,
      cutType: "ravni",
      colorTone: "plosca",
    });

    // 4 noge mize
    const legX1 = overhangX + legSize / 2;
    const legX2 = L - overhangX - legSize / 2;
    const legZ1 = overhangZ + legSize / 2;
    const legZ2 = W - overhangZ - legSize / 2;
    [
      [legX1, legZ1],
      [legX2, legZ1],
      [legX1, legZ2],
      [legX2, legZ2],
    ].forEach(([lxPos, lzPos], idx) => {
      parts.push({
        id: `noga-${idx}`,
        partCode: "P-02",
        name: "Noga mize",
        profileSpec: `Profil ${Math.round(legSize)}×${Math.round(legSize)} mm`,
        category: "profil",
        cx: lxPos,
        cy: legHeight / 2,
        cz: lzPos,
        lx: legSize,
        ly: legHeight,
        lz: legSize,
        cutLengthMm: Math.round(legHeight),
        cutWidthMm: Math.round(legSize),
        thicknessMm: Math.round(legSize),
        cutAngleLeftDeg: isMiter ? 45 : 90,
        cutAngleRightDeg: 90,
        cutType: isMiter ? "zajera" : "ravni",
        colorTone: "primarni",
      });
    });

    // Vzdolžni podokvir (2x)
    const longSpan = Math.max(100, legX2 - legX1 - legSize);
    [legZ1, legZ2].forEach((cz, idx) => {
      parts.push({
        id: `vzdolzna-vez-${idx}`,
        partCode: "P-03",
        name: "Vzdolžna vez podokvirja",
        profileSpec: `Profil ${Math.round(legSize)}×${Math.round(frameH)} mm`,
        category: "profil",
        cx: L / 2,
        cy: legHeight - frameH / 2,
        cz,
        lx: longSpan,
        ly: frameH,
        lz: legSize * 0.85,
        cutLengthMm: Math.round(isMiter ? longSpan + legSize * 2 : longSpan),
        cutWidthMm: Math.round(frameH),
        thicknessMm: Math.round(legSize * 0.85),
        cutAngleLeftDeg: isMiter ? 45 : 90,
        cutAngleRightDeg: isMiter ? 45 : 90,
        cutType: isMiter ? "zajera" : "ravni",
        colorTone: "sekundarni",
      });
    });

    // Prečni podokvir (2x) + spodnji prečni povezovalni profili
    const shortSpan = Math.max(100, legZ2 - legZ1 - legSize);
    [legX1, legX2].forEach((cx, idx) => {
      parts.push({
        id: `precna-vez-zgoraj-${idx}`,
        partCode: "P-04",
        name: "Prečna vez podokvirja",
        profileSpec: `Profil ${Math.round(legSize)}×${Math.round(frameH)} mm`,
        category: "profil",
        cx,
        cy: legHeight - frameH / 2,
        cz: W / 2,
        lx: legSize * 0.85,
        ly: frameH,
        lz: shortSpan,
        cutLengthMm: Math.round(isMiter ? shortSpan + legSize * 2 : shortSpan),
        cutWidthMm: Math.round(frameH),
        thicknessMm: Math.round(legSize * 0.85),
        cutAngleLeftDeg: isMiter ? 45 : 90,
        cutAngleRightDeg: isMiter ? 45 : 90,
        cutType: isMiter ? "zajera" : "ravni",
        colorTone: "sekundarni",
      });

      parts.push({
        id: `precna-vez-spodaj-${idx}`,
        partCode: "P-05",
        name: "Spodnja stranska prečka",
        profileSpec: `Profil ${Math.round(legSize * 0.8)}×${Math.round(legSize * 0.8)} mm`,
        category: "profil",
        cx,
        cy: stretcherY,
        cz: W / 2,
        lx: legSize * 0.8,
        ly: legSize * 0.8,
        lz: shortSpan,
        cutLengthMm: Math.round(shortSpan),
        cutWidthMm: Math.round(legSize * 0.8),
        thicknessMm: Math.round(legSize * 0.8),
        cutAngleLeftDeg: 90,
        cutAngleRightDeg: 90,
        cutType: "ravni",
        colorTone: "polnilo",
      });
    });

    // Sredinska vzdolžna opora spodaj
    parts.push({
      id: "sredinska-vez-spodaj",
      partCode: "P-06",
      name: "Sredinska vzdolžna opora",
      profileSpec: `Profil ${Math.round(legSize * 0.8)}×${Math.round(legSize * 0.8)} mm`,
      category: "profil",
      cx: L / 2,
      cy: stretcherY,
      cz: W / 2,
      lx: longSpan + legSize,
      ly: legSize * 0.8,
      lz: legSize * 0.8,
      cutLengthMm: Math.round(longSpan + legSize),
      cutWidthMm: Math.round(legSize * 0.8),
      thicknessMm: Math.round(legSize * 0.8),
      cutAngleLeftDeg: 90,
      cutAngleRightDeg: 90,
      cutType: "ravni",
      colorTone: "polnilo",
    });
  } else if (templateId === "omara") {
    const boardT = Math.min(38, Math.max(12, T));
    const plinthH = Math.min(120, Math.max(60, Math.round(H * 0.045)));
    const backT = 8;
    const isMiter = A < 85;
    const innerWidth = Math.max(100, L - 2 * boardT);
    const innerDepth = Math.max(100, W - backT);

    // L in D stranica korpusa
    [boardT / 2, L - boardT / 2].forEach((cx, idx) => {
      parts.push({
        id: `stranica-${idx}`,
        partCode: "P-01",
        name: "Stranska plošča (stranica)",
        profileSpec: `Plošča d=${Math.round(boardT)} mm`,
        category: "plosca",
        cx,
        cy: H / 2,
        cz: W / 2,
        lx: boardT,
        ly: H,
        lz: W,
        cutLengthMm: Math.round(H),
        cutWidthMm: Math.round(W),
        thicknessMm: Math.round(boardT),
        cutAngleLeftDeg: isMiter ? 45 : 90,
        cutAngleRightDeg: 90,
        cutType: isMiter ? "zajera" : "ravni",
        colorTone: "primarni",
      });
    });

    // Stropna plošča in dno korpusa
    parts.push({
      id: "strop-omare",
      partCode: "P-02",
      name: "Zgornja in spodnja plošča korpusa",
      profileSpec: `Plošča d=${Math.round(boardT)} mm`,
      category: "plosca",
      cx: L / 2,
      cy: H - boardT / 2,
      cz: backT + innerDepth / 2,
      lx: isMiter ? L : innerWidth,
      ly: boardT,
      lz: innerDepth,
      cutLengthMm: Math.round(isMiter ? L : innerWidth),
      cutWidthMm: Math.round(innerDepth),
      thicknessMm: Math.round(boardT),
      cutAngleLeftDeg: isMiter ? 45 : 90,
      cutAngleRightDeg: isMiter ? 45 : 90,
      cutType: isMiter ? "zajera" : "ravni",
      colorTone: "plosca",
    });

    parts.push({
      id: "dno-omare",
      partCode: "P-02",
      name: "Zgornja in spodnja plošča korpusa",
      profileSpec: `Plošča d=${Math.round(boardT)} mm`,
      category: "plosca",
      cx: L / 2,
      cy: plinthH + boardT / 2,
      cz: backT + innerDepth / 2,
      lx: innerWidth,
      ly: boardT,
      lz: innerDepth,
      cutLengthMm: Math.round(isMiter ? L : innerWidth),
      cutWidthMm: Math.round(innerDepth),
      thicknessMm: Math.round(boardT),
      cutAngleLeftDeg: isMiter ? 45 : 90,
      cutAngleRightDeg: isMiter ? 45 : 90,
      cutType: isMiter ? "zajera" : "ravni",
      colorTone: "plosca",
    });

    // Podnožna maska (cokel spredaj in zadaj)
    parts.push({
      id: "cokel-spredaj",
      partCode: "P-03",
      name: "Podnožna letev (cokel)",
      profileSpec: `Plošča d=${Math.round(boardT)} mm`,
      category: "plosca",
      cx: L / 2,
      cy: plinthH / 2,
      cz: W - 30 - boardT / 2,
      lx: innerWidth,
      ly: plinthH,
      lz: boardT,
      cutLengthMm: Math.round(innerWidth),
      cutWidthMm: Math.round(plinthH),
      thicknessMm: Math.round(boardT),
      cutAngleLeftDeg: 90,
      cutAngleRightDeg: 90,
      cutType: "ravni",
      colorTone: "sekundarni",
    });

    // Hrbtišče
    const backH = Math.max(200, H - plinthH);
    parts.push({
      id: "hrbtisce",
      partCode: "P-04",
      name: "Hrbtišče omare",
      profileSpec: `Plošča d=${backT} mm`,
      category: "plosca",
      cx: L / 2,
      cy: plinthH + backH / 2,
      cz: backT / 2,
      lx: L - boardT,
      ly: backH,
      lz: backT,
      cutLengthMm: Math.round(backH),
      cutWidthMm: Math.round(L - boardT),
      thicknessMm: backT,
      cutAngleLeftDeg: 90,
      cutAngleRightDeg: 90,
      cutType: "ravni",
      colorTone: "sekundarni",
    });

    // Notranje premične/fiksne police glede na S (razmik)
    const usableH = Math.max(100, H - plinthH - 2 * boardT);
    const shelfCount = Math.max(1, Math.min(12, Math.floor(usableH / Math.max(160, S + boardT))));
    const actualShelfGap = usableH / (shelfCount + 1);
    const shelfDepth = Math.max(80, innerDepth - 15);
    for (let s = 1; s <= shelfCount; s++) {
      const cy = plinthH + boardT + s * actualShelfGap;
      parts.push({
        id: `polica-omare-${s}`,
        partCode: "P-05",
        name: "Notranja polica omare",
        profileSpec: `Plošča d=${Math.round(boardT)} mm`,
        category: "plosca",
        cx: L / 2,
        cy,
        cz: backT + shelfDepth / 2,
        lx: innerWidth - 2,
        ly: boardT,
        lz: shelfDepth,
        cutLengthMm: Math.round(innerWidth - 2),
        cutWidthMm: Math.round(shelfDepth),
        thicknessMm: Math.round(boardT),
        cutAngleLeftDeg: 90,
        cutAngleRightDeg: 90,
        cutType: "ravni",
        colorTone: "polnilo",
      });
    }
  } else if (templateId === "okvir") {
    const faceW = Math.min(Math.round(L * 0.25), Math.max(15, T));
    const depthW = Math.max(20, W);
    const isMiter = A <= 65;

    // Leva in desna pokončna stojka okvirja
    [faceW / 2, L - faceW / 2].forEach((cx, idx) => {
      parts.push({
        id: `stojka-okvirja-${idx}`,
        partCode: "P-01",
        name: "Pokončni profil okvirja",
        profileSpec: `Cev ${Math.round(faceW)}×${Math.round(depthW)} mm`,
        category: "profil",
        cx,
        cy: H / 2,
        cz: depthW / 2,
        lx: faceW,
        ly: H,
        lz: depthW,
        cutLengthMm: Math.round(H),
        cutWidthMm: Math.round(faceW),
        thicknessMm: Math.round(depthW),
        cutAngleLeftDeg: isMiter ? Math.round(A) : 90,
        cutAngleRightDeg: isMiter ? Math.round(A) : 90,
        cutType: isMiter ? "zajera" : "ravni",
        colorTone: "primarni",
      });
    });

    // Zgornji in spodnji profil okvirja
    const innerSpanX = Math.max(60, L - 2 * faceW);
    [faceW / 2, H - faceW / 2].forEach((cy, idx) => {
      parts.push({
        id: `vodoravni-okvir-${idx}`,
        partCode: "P-02",
        name: "Zgornji / spodnji profil okvirja",
        profileSpec: `Cev ${Math.round(faceW)}×${Math.round(depthW)} mm`,
        category: "profil",
        cx: L / 2,
        cy,
        cz: depthW / 2,
        lx: isMiter ? L : innerSpanX,
        ly: faceW,
        lz: depthW,
        cutLengthMm: Math.round(isMiter ? L : innerSpanX),
        cutWidthMm: Math.round(faceW),
        thicknessMm: Math.round(depthW),
        cutAngleLeftDeg: isMiter ? Math.round(A) : 90,
        cutAngleRightDeg: isMiter ? Math.round(A) : 90,
        cutType: isMiter ? "zajera" : "ravni",
        colorTone: "primarni",
      });
    });

    // Vmesne ojačitvene prečke glede na razmik S
    const clearH = Math.max(80, H - 2 * faceW);
    const barCount = Math.max(1, Math.min(10, Math.floor(clearH / Math.max(180, S))));
    const barGap = clearH / (barCount + 1);
    for (let i = 1; i <= barCount; i++) {
      const cy = faceW + i * barGap;
      parts.push({
        id: `vmesna-precka-okvirja-${i}`,
        partCode: "P-03",
        name: "Vmesna ojačitvena prečka",
        profileSpec: `Cev ${Math.round(faceW * 0.8)}×${Math.round(depthW * 0.8)} mm`,
        category: "polnilo",
        cx: L / 2,
        cy,
        cz: depthW / 2,
        lx: innerSpanX,
        ly: faceW * 0.8,
        lz: depthW * 0.8,
        cutLengthMm: Math.round(innerSpanX),
        cutWidthMm: Math.round(faceW * 0.8),
        thicknessMm: Math.round(depthW * 0.8),
        cutAngleLeftDeg: 90,
        cutAngleRightDeg: 90,
        cutType: "ravni",
        colorTone: "polnilo",
      });
    }
  } else {
    // Predloga: "polica" (Večetažni regal / polica z nosilci in konzolnimi oporniki)
    const uprightSize = Math.max(25, Math.min(60, Math.round(T * 1.2)));
    const shelfThick = Math.max(15, Math.min(50, T));
    const colsX = L > 1800 ? 3 : 2;

    // Pokončni stebrički spredaj in zadaj
    for (let ix = 0; ix < colsX; ix++) {
      const cx = uprightSize / 2 + ix * ((L - uprightSize) / (colsX - 1));
      [uprightSize / 2, W - uprightSize / 2].forEach((cz, iz) => {
        parts.push({
          id: `stojka-police-${ix}-${iz}`,
          partCode: "P-01",
          name: "Pokončni nosilec regala",
          profileSpec: `Profil ${Math.round(uprightSize)}×${Math.round(uprightSize)} mm`,
          category: "profil",
          cx,
          cy: H / 2,
          cz,
          lx: uprightSize,
          ly: H,
          lz: uprightSize,
          cutLengthMm: Math.round(H),
          cutWidthMm: Math.round(uprightSize),
          thicknessMm: Math.round(uprightSize),
          cutAngleLeftDeg: 90,
          cutAngleRightDeg: 90,
          cutType: "ravni",
          colorTone: "primarni",
        });
      });
    }

    // Etažne police in stranski nosilci
    const bottomOffset = 100;
    const usableSpanH = Math.max(200, H - bottomOffset - shelfThick);
    const tierCount = Math.max(2, Math.min(10, Math.floor(usableSpanH / Math.max(180, S)) + 1));
    const tierStep = tierCount > 1 ? usableSpanH / (tierCount - 1) : 0;
    const crossBarLen = Math.max(80, W - 2 * uprightSize);

    for (let t = 0; t < tierCount; t++) {
      const topY = bottomOffset + shelfThick + t * tierStep;
      // Etažna plošča police
      parts.push({
        id: `etaza-polica-${t}`,
        partCode: "P-02",
        name: "Etažna polica",
        profileSpec: `Plošča d=${Math.round(shelfThick)} mm`,
        category: "plosca",
        cx: L / 2,
        cy: topY - shelfThick / 2,
        cz: W / 2,
        lx: L,
        ly: shelfThick,
        lz: W,
        cutLengthMm: Math.round(L),
        cutWidthMm: Math.round(W),
        thicknessMm: Math.round(shelfThick),
        cutAngleLeftDeg: 90,
        cutAngleRightDeg: 90,
        cutType: "ravni",
        colorTone: "plosca",
      });

      // Stranski prečni nosilci pod vsako polico
      for (let ix = 0; ix < colsX; ix++) {
        const cx = uprightSize / 2 + ix * ((L - uprightSize) / (colsX - 1));
        parts.push({
          id: `precka-police-${t}-${ix}`,
          partCode: "P-03",
          name: "Stranska prečna opora police",
          profileSpec: `Profil ${Math.round(uprightSize * 0.85)}×${Math.round(uprightSize * 0.85)} mm`,
          category: "nosilec",
          cx,
          cy: topY - shelfThick - (uprightSize * 0.85) / 2,
          cz: W / 2,
          lx: uprightSize * 0.85,
          ly: uprightSize * 0.85,
          lz: crossBarLen,
          cutLengthMm: Math.round(crossBarLen),
          cutWidthMm: Math.round(uprightSize * 0.85),
          thicknessMm: Math.round(uprightSize * 0.85),
          cutAngleLeftDeg: 90,
          cutAngleRightDeg: 90,
          cutType: "ravni",
          colorTone: "sekundarni",
        });
      }
    }

    // Zadnje križne / poševne opore pod izbranim kotom A
    const braceAngle = Math.min(65, Math.max(25, Math.round(A)));
    const braceLen = Math.min(
      Math.hypot(L * 0.8, H * 0.6),
      (L - 2 * uprightSize) / Math.max(0.4, Math.cos((braceAngle * Math.PI) / 180))
    );
    parts.push({
      id: "zadnja-diagonala-1",
      partCode: "P-04",
      name: "Diagonalna zavetrovalna vez",
      profileSpec: `Trak / cev ${Math.round(uprightSize * 0.7)}×15 mm`,
      category: "polnilo",
      cx: L / 2,
      cy: H / 2,
      cz: uprightSize * 0.4,
      lx: braceLen,
      ly: Math.max(18, uprightSize * 0.6),
      lz: 12,
      rotZDeg: braceAngle,
      cutLengthMm: Math.round(braceLen),
      cutWidthMm: Math.round(Math.max(18, uprightSize * 0.6)),
      thicknessMm: 12,
      cutAngleLeftDeg: braceAngle,
      cutAngleRightDeg: 90 - braceAngle,
      cutType: "posevni",
      colorTone: "polnilo",
    });
  }

  return parts;
}

function aggregateBom(parts: Part3D[], material: string): BomItem[] {
  const map = new Map<string, BomItem>();

  for (const p of parts) {
    const key = [
      p.partCode,
      p.name,
      p.profileSpec,
      p.cutLengthMm,
      p.cutWidthMm,
      p.thicknessMm,
      p.cutAngleLeftDeg,
      p.cutAngleRightDeg,
    ].join("|");

    const existing = map.get(key);
    if (existing) {
      existing.kolicina += 1;
    } else {
      map.set(key, {
        oznaka: p.partCode,
        naziv: p.name,
        specifikacija: p.profileSpec,
        kategorija: p.category,
        dolzinaMm: p.cutLengthMm,
        sirinaMm: p.cutWidthMm,
        debelinaMm: p.thicknessMm,
        kolicina: 1,
        material,
        kotRezaLeviDeg: p.cutAngleLeftDeg,
        kotRezaDesniDeg: p.cutAngleRightDeg,
        oblikaReza: p.cutType,
      });
    }
  }

  const list = Array.from(map.values()).sort((a, b) =>
    a.oznaka.localeCompare(b.oznaka, "sl")
  );
  // Preštevilči pozicije zaporedno P-01, P-02, ...
  return list.map((item, idx) => ({
    ...item,
    oznaka: `P-${String(idx + 1).padStart(2, "0")}`,
  }));
}

function computeScaleDenominator(
  scaleMode: ProjectData["scaleMode"],
  sheetW: number,
  sheetH: number,
  L: number,
  W: number,
  H: number,
  prerezModelW: number
): number {
  if (scaleMode !== "auto") {
    const parsed = Number(scaleMode.replace("1:", ""));
    if (Number.isFinite(parsed) && parsed > 0) {
      return parsed;
    }
  }

  // Notranje polje lista brez robov in glave risbe
  const innerW = sheetW - 28; // 20 levo + 8 desno
  const innerH = sheetH - 16; // 8 zgoraj + 8 spodaj
  const titleBlockH = sheetW > 350 ? 40 : 35;

  // Razporeditev B: levi stolpec NARIS (L) + TLORIS (L), desni stolpec STRANSKI (W) + PREREZ (prerezW) drug pod drugim
  const horizontalPaddingMm = sheetW > 350 ? 82 : 58;
  const availModelWidthPaper = Math.max(60, innerW - horizontalPaddingMm);

  // V levem stolpcu sta: NARIS (H) + TLORIS (W)
  const leftVerticalPaddingMm = sheetW > 350 ? 76 : 64;
  const availLeftHeightPaper = Math.max(50, innerH - leftVerticalPaddingMm);

  // V desnem stolpcu sta drug pod drugim: STRANSKI (H) + PREREZ (H)
  const availRightHeightPaper = Math.max(
    42,
    innerH - titleBlockH - (sheetW > 350 ? 34 : 28)
  );

  const reqHoriz = (L + Math.max(W, prerezModelW)) / availModelWidthPaper;
  const reqVertLeft = (H + W) / availLeftHeightPaper;
  const reqVertRight = (2 * H) / availRightHeightPaper;

  const rawMinScale = Math.max(reqHoriz, reqVertLeft, reqVertRight);
  const standardScales = [1, 2, 2.5, 5, 10, 15, 20, 25, 30, 40, 50, 75, 100, 150, 200];
  for (const s of standardScales) {
    if (s >= rawMinScale) return s;
  }
  return Math.ceil(rawMinScale / 50) * 50;
}

function generateHatchLinesForRect(rect: Rect2D, stepMm = 1.6): Line2D[] {
  const lines: Line2D[] = [];
  const { x, y, w, h } = rect;
  if (w <= 0.25 || h <= 0.25) return lines;

  // 45° šrafura: u + v = c, kjer u ∈ [0, w], v ∈ [0, h]
  const maxC = w + h;
  for (let c = stepMm * 0.6; c < maxC; c += stepMm) {
    // Presečišča s stranicami pravokotnika [0,w]×[0,h]
    const pts: Array<[number, number]> = [];
    // u = 0 => v = c
    if (c >= 0 && c <= h) pts.push([x, y + c]);
    // v = 0 => u = c
    if (c > 0 && c <= w) pts.push([x + c, y]);
    // u = w => v = c - w
    if (c - w > 0 && c - w <= h) pts.push([x + w, y + (c - w)]);
    // v = h => u = c - h
    if (c - h >= 0 && c - h < w) pts.push([x + (c - h), y + h]);

    if (pts.length >= 2) {
      lines.push({
        x1: pts[0][0],
        y1: pts[0][1],
        x2: pts[1][0],
        y2: pts[1][1],
        kind: "hatch",
      });
    }
  }
  return lines;
}

function buildRotatedPartLines2D(
  cxPaper: number,
  cyPaper: number,
  lenPaper: number,
  thickPaper: number,
  angleDeg: number
): Line2D[] {
  // Kot v SVG/listu (os Y raste navzdol, zato negiramo dvig Y)
  const rad = (-angleDeg * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const hw = lenPaper / 2;
  const hh = thickPaper / 2;
  const corners: Array<[number, number]> = [
    [-hw, -hh],
    [hw, -hh],
    [hw, hh],
    [-hw, hh],
  ].map(([ux, uy]) => [
    cxPaper + ux * cos - uy * sin,
    cyPaper + ux * sin + uy * cos,
  ]);

  const out: Line2D[] = [];
  for (let i = 0; i < 4; i++) {
    const [x1, y1] = corners[i];
    const [x2, y2] = corners[(i + 1) % 4];
    out.push({ x1, y1, x2, y2, kind: "visible" });
  }
  return out;
}

function buildTechnicalSheet(
  project: ProjectData,
  d: DimensionsMm,
  parts: Part3D[]
): TechnicalSheetData {
  const isA3 = project.sheetFormat === "A3";
  const sheetWidthMm = isA3 ? 420 : 297;
  const sheetHeightMm = isA3 ? 297 : 210;
  const marginLeftMm = 20;
  const marginTopMm = 8;
  const marginRightMm = 8;
  const marginBottomMm = 8;

  const L = d.lengthMm;
  const W = d.widthMm;
  const H = d.heightMm;

  // Pri stopnicah naredimo vzdolžni prerez A-A po sredini širine (Z = W/2), sicer prečni prerez po sredini dolžine (X = L/2)
  const longitudinalSection = project.templateId === "stopnice";
  const prerezModelW = longitudinalSection ? L : W;
  // Stopnice z ograjo: skupna višina modela vključi ograjo (H + 950 mm), kota V pa ostane etažna višina H
  const effectiveH = longitudinalSection ? H + 950 : H;
  const prerezModelH = effectiveH;

  const scaleDen = computeScaleDenominator(
    project.scaleMode,
    sheetWidthMm,
    sheetHeightMm,
    L,
    W,
    effectiveH,
    prerezModelW
  );
  const scale = 1 / scaleDen;

  // Velikosti modelov na papirju v mm (1:scaleDen)
  const narisW = L * scale;
  const narisH = effectiveH * scale;
  const tlorisW = L * scale;
  const tlorisH = W * scale;
  const stranskiW = W * scale;
  const stranskiH = effectiveH * scale;
  const prerezW = prerezModelW * scale;
  const prerezH = prerezModelH * scale;

  // Razporeditev B: levi stolpec NARIS + TLORIS, desni stolpec STRANSKI + PREREZ drug pod drugim — centrirano navpično
  const innerLeft = marginLeftMm + (isA3 ? 16 : 13);
  const colGap1 = isA3 ? 32 : 24;
  const rowGap = isA3 ? 36 : 30;
  const tbHForLayout = isA3 ? 36 : 33;
  const titleBlockTop = sheetHeightMm - marginBottomMm - tbHForLayout;
  const availTop = marginTopMm;
  const availBottom = titleBlockTop - 8;
  const availH = availBottom - availTop;
  const leftBlockH = narisH + rowGap + tlorisH + 22;
  const rightBlockH = stranskiH + rowGap + prerezH + 22;
  const blockH = Math.max(leftBlockH, rightBlockH);
  const innerTop =
    blockH < availH
      ? availTop + (availH - blockH) / 2 + 12
      : marginTopMm + (isA3 ? 18 : 15);

  // Izhodišča posameznih pogledov (originX = levi rob modela, originY = spodnji rob modela na papirju)
  const narisOriginX = innerLeft;
  const narisOriginY = innerTop + narisH;

  const tlorisOriginX = narisOriginX;
  const tlorisOriginY = narisOriginY + rowGap + tlorisH;

  const stranskiOriginX = narisOriginX + narisW + colGap1;
  const stranskiOriginY = narisOriginY;

  // Prerez pod stranskim risom (isti X, spodaj) — naslovi se ne prekrivajo vodoravno
  const prerezOriginX = stranskiOriginX;
  const prerezOriginY = stranskiOriginY + rowGap + prerezH;

  // 1) NARIS (X, Y)
  const narisRects: Rect2D[] = [];
  const narisLines: Line2D[] = [];
  for (const p of parts) {
    const cxP = narisOriginX + p.cx * scale;
    const cyP = narisOriginY - p.cy * scale;
    const wP = p.lx * scale;
    const hP = p.ly * scale;
    if (p.rotZDeg && Math.abs(p.rotZDeg) > 0.5) {
      narisLines.push(...buildRotatedPartLines2D(cxP, cyP, wP, hP, p.rotZDeg));
    } else {
      narisRects.push({
        x: cxP - wP / 2,
        y: cyP - hP / 2,
        w: wP,
        h: hP,
        kind: "visible",
      });
    }
  }

  // Navpična in vodoravna središčnica simetrije na narisu + ravnina prereza A-A
  narisLines.push({
    x1: narisOriginX + narisW / 2,
    y1: narisOriginY - narisH - 4,
    x2: narisOriginX + narisW / 2,
    y2: narisOriginY + 4,
    kind: longitudinalSection ? "center" : "section-plane",
  });
  narisLines.push({
    x1: narisOriginX - 3,
    y1: narisOriginY - narisH / 2,
    x2: narisOriginX + narisW + 3,
    y2: narisOriginY - narisH / 2,
    kind: "center",
  });

  const narisDimensions: DimensionAnnotation2D[] = [
    // Skupna dolžina L zgoraj (na vrhu modela, pri stopnicah nad ograjo) — višje, da ne trči z naslovom pogleda
    {
      x1: narisOriginX,
      y1: narisOriginY - narisH,
      x2: narisOriginX + narisW,
      y2: narisOriginY - narisH,
      offsetMm: -10.5,
      orientation: "horizontal",
      text: `${formatMmValue(L)}`,
    },
    // Skupna višina V levo (etažna višina H, pri stopnicah brez ograje)
    {
      x1: narisOriginX,
      y1: narisOriginY,
      x2: narisOriginX,
      y2: narisOriginY - H * scale,
      offsetMm: -7.5,
      orientation: "vertical",
      text: `${formatMmValue(H)}`,
    },
  ];

  // Dodatna notranja kota razmika (r) na narisu, če ustreza merilu
  if (d.spacingMm * scale >= 3.2 && d.spacingMm < L * 0.95) {
    const isVertSpacing =
      project.templateId === "omara" ||
      project.templateId === "polica" ||
      project.templateId === "stopnice" ||
      project.templateId === "miza" ||
      project.templateId === "okvir";

    if (isVertSpacing && d.spacingMm < H) {
      narisDimensions.push({
        x1: narisOriginX + narisW,
        y1: narisOriginY,
        x2: narisOriginX + narisW,
        y2: narisOriginY - d.spacingMm * scale,
        offsetMm: 6.5,
        orientation: "vertical",
        text: `r=${formatMmValue(d.spacingMm)}`,
      });
    } else if (!isVertSpacing && d.spacingMm < L) {
      const startX = narisOriginX + Math.min(narisW * 0.25, 8);
      narisDimensions.push({
        x1: startX,
        y1: narisOriginY,
        x2: startX + d.spacingMm * scale,
        y2: narisOriginY,
        offsetMm: 6.5,
        orientation: "horizontal",
        text: `r=${formatMmValue(d.spacingMm)}`,
      });
    }
  }

  const narisAngles: AngleAnnotation2D[] = [];
  if (d.angleDeg > 0 && d.angleDeg < 89.5) {
    narisAngles.push({
      cx: narisOriginX + Math.min(8, narisW * 0.2),
      cy: narisOriginY - Math.min(8, narisH * 0.2),
      radiusMm: 6,
      startDeg: 0,
      endDeg: d.angleDeg,
      text: `${formatMmValue(d.angleDeg)}°`,
    });
  }

  // 2) TLORIS (X, Z) - pogled od zgoraj pod narisom
  const tlorisRects: Rect2D[] = [];
  const tlorisLines: Line2D[] = [];
  for (const p of parts) {
    const xSpan =
      p.rotZDeg && Math.abs(p.rotZDeg) > 0.5
        ? Math.abs(p.lx * Math.cos((p.rotZDeg * Math.PI) / 180)) +
          Math.abs(p.ly * Math.sin((p.rotZDeg * Math.PI) / 180))
        : p.lx;
    const cxP = tlorisOriginX + p.cx * scale;
    const czP = tlorisOriginY - (W - p.cz) * scale;
    const wP = xSpan * scale;
    const hP = p.lz * scale;
    tlorisRects.push({
      x: cxP - wP / 2,
      y: czP - hP / 2,
      w: wP,
      h: hP,
      kind: "visible",
    });
  }

  // Središčnice in prerezna črta A-A v tlorisu
  tlorisLines.push({
    x1: tlorisOriginX - 3,
    y1: tlorisOriginY - tlorisH / 2,
    x2: tlorisOriginX + tlorisW + 3,
    y2: tlorisOriginY - tlorisH / 2,
    kind: longitudinalSection ? "section-plane" : "center",
  });
  tlorisLines.push({
    x1: tlorisOriginX + tlorisW / 2,
    y1: tlorisOriginY - tlorisH - 3,
    x2: tlorisOriginX + tlorisW / 2,
    y2: tlorisOriginY + 3,
    kind: longitudinalSection ? "center" : "section-plane",
  });

  const tlorisDimensions: DimensionAnnotation2D[] = [
    {
      x1: tlorisOriginX,
      y1: tlorisOriginY,
      x2: tlorisOriginX + tlorisW,
      y2: tlorisOriginY,
      offsetMm: 7,
      orientation: "horizontal",
      text: `${formatMmValue(L)}`,
    },
    {
      x1: tlorisOriginX,
      y1: tlorisOriginY,
      x2: tlorisOriginX,
      y2: tlorisOriginY - tlorisH,
      offsetMm: -7.5,
      orientation: "vertical",
      text: `${formatMmValue(W)}`,
    },
  ];

  // 3) STRANSKI RIS (Z, Y) - pogled z leve strani
  const stranskiRects: Rect2D[] = [];
  const stranskiLines: Line2D[] = [];
  for (const p of parts) {
    const ySpan =
      p.rotZDeg && Math.abs(p.rotZDeg) > 0.5
        ? Math.abs(p.lx * Math.sin((p.rotZDeg * Math.PI) / 180)) +
          Math.abs(p.ly * Math.cos((p.rotZDeg * Math.PI) / 180))
        : p.ly;
    const czP = stranskiOriginX + p.cz * scale;
    const cyP = stranskiOriginY - p.cy * scale;
    const wP = p.lz * scale;
    const hP = ySpan * scale;
    stranskiRects.push({
      x: czP - wP / 2,
      y: cyP - hP / 2,
      w: wP,
      h: hP,
      kind: "visible",
    });
  }

  stranskiLines.push({
    x1: stranskiOriginX + stranskiW / 2,
    y1: stranskiOriginY - stranskiH - 3,
    x2: stranskiOriginX + stranskiW / 2,
    y2: stranskiOriginY + 3,
    kind: "center",
  });

  const stranskiDimensions: DimensionAnnotation2D[] = [
    {
      x1: stranskiOriginX,
      y1: stranskiOriginY - stranskiH,
      x2: stranskiOriginX + stranskiW,
      y2: stranskiOriginY - stranskiH,
      offsetMm: -10.5,
      orientation: "horizontal",
      text: `${formatMmValue(W)}`,
    },
    {
      x1: stranskiOriginX + stranskiW,
      y1: stranskiOriginY,
      x2: stranskiOriginX + stranskiW,
      y2: stranskiOriginY - H * scale,
      offsetMm: 7,
      orientation: "vertical",
      text: `${formatMmValue(H)}`,
    },
  ];

  // 4) PREREZ A-A (resnični geometrijski prerez s 45° šrafuro ISO 128!)
  const prerezRects: Rect2D[] = [];
  const prerezLines: Line2D[] = [];
  const cutPlaneCoord = longitudinalSection ? W / 2 : L / 2;

  for (const p of parts) {
    if (longitudinalSection) {
      // Ravnina Z = W / 2 -> projekcija v (X, Y)
      const zMin = p.cz - p.lz / 2;
      const zMax = p.cz + p.lz / 2;
      const isCut = cutPlaneCoord >= zMin - 1 && cutPlaneCoord <= zMax + 1;
      const cxP = prerezOriginX + p.cx * scale;
      const cyP = prerezOriginY - p.cy * scale;
      const wP = p.lx * scale;
      const hP = p.ly * scale;

      if (p.rotZDeg && Math.abs(p.rotZDeg) > 0.5) {
        if (p.cz <= cutPlaneCoord + p.lz) {
          prerezLines.push(...buildRotatedPartLines2D(cxP, cyP, wP, hP, p.rotZDeg));
        }
      } else if (isCut) {
        const rect: Rect2D = {
          x: cxP - wP / 2,
          y: cyP - hP / 2,
          w: wP,
          h: hP,
          kind: "filled-cut",
          hatched: true,
        };
        prerezRects.push(rect);
        prerezLines.push(...generateHatchLinesForRect(rect, 1.5));
      } else if (p.cz < cutPlaneCoord) {
        prerezRects.push({
          x: cxP - wP / 2,
          y: cyP - hP / 2,
          w: wP,
          h: hP,
          kind: "hidden",
        });
      }
    } else {
      // Ravnina X = L / 2 -> projekcija v (Z, Y)
      const xMin = p.cx - p.lx / 2;
      const xMax = p.cx + p.lx / 2;
      const isCut = cutPlaneCoord >= xMin - 1 && cutPlaneCoord <= xMax + 1;
      const czP = prerezOriginX + p.cz * scale;
      const cyP = prerezOriginY - p.cy * scale;
      const wP = p.lz * scale;
      const hP = p.ly * scale;

      if (isCut) {
        const rect: Rect2D = {
          x: czP - wP / 2,
          y: cyP - hP / 2,
          w: wP,
          h: hP,
          kind: "filled-cut",
          hatched: true,
        };
        prerezRects.push(rect);
        prerezLines.push(...generateHatchLinesForRect(rect, 1.4));
      } else if (p.cx < cutPlaneCoord) {
        prerezRects.push({
          x: czP - wP / 2,
          y: cyP - hP / 2,
          w: wP,
          h: hP,
          kind: "hidden",
        });
      }
    }
  }

  prerezLines.push({
    x1: prerezOriginX + prerezW / 2,
    y1: prerezOriginY - prerezH - 3,
    x2: prerezOriginX + prerezW / 2,
    y2: prerezOriginY + 3,
    kind: "center",
  });

  const prerezDimensions: DimensionAnnotation2D[] = [
    {
      x1: prerezOriginX,
      y1: prerezOriginY - prerezH,
      x2: prerezOriginX + prerezW,
      y2: prerezOriginY - prerezH,
      offsetMm: -10.5,
      orientation: "horizontal",
      text: `${formatMmValue(prerezModelW)}`,
    },
    {
      x1: prerezOriginX + prerezW,
      y1: prerezOriginY,
      x2: prerezOriginX + prerezW,
      y2: prerezOriginY - prerezH,
      offsetMm: 7,
      orientation: "vertical",
      text: `d=${formatMmValue(d.thicknessMm)}`,
    },
  ];

  const padBox = 12;
  const views: View2DData[] = [
    {
      id: "naris",
      title: "NARIS",
      subtitle: "Pogled od spredaj",
      boxX: narisOriginX - padBox,
      boxY: narisOriginY - narisH - padBox,
      boxW: narisW + padBox * 2,
      boxH: narisH + padBox * 2,
      originX: narisOriginX,
      originY: narisOriginY,
      modelSpanW: L,
      modelSpanH: effectiveH,
      rects: narisRects,
      lines: narisLines,
      dimensions: narisDimensions,
      angles: narisAngles,
      dxfOffsetXMm: 0,
      dxfOffsetYMm: W + 600,
    },
    {
      id: "tloris",
      title: "TLORIS",
      subtitle: "Pogled od zgoraj",
      boxX: tlorisOriginX - padBox,
      boxY: tlorisOriginY - tlorisH - padBox,
      boxW: tlorisW + padBox * 2,
      boxH: tlorisH + padBox * 2,
      originX: tlorisOriginX,
      originY: tlorisOriginY,
      modelSpanW: L,
      modelSpanH: W,
      rects: tlorisRects,
      lines: tlorisLines,
      dimensions: tlorisDimensions,
      angles: [],
      dxfOffsetXMm: 0,
      dxfOffsetYMm: 0,
    },
    {
      id: "stranski",
      title: "STRANSKI RIS",
      subtitle: "Pogled s strani",
      boxX: stranskiOriginX - padBox,
      boxY: stranskiOriginY - stranskiH - padBox,
      boxW: stranskiW + padBox * 2,
      boxH: stranskiH + padBox * 2,
      originX: stranskiOriginX,
      originY: stranskiOriginY,
      modelSpanW: W,
      modelSpanH: effectiveH,
      rects: stranskiRects,
      lines: stranskiLines,
      dimensions: stranskiDimensions,
      angles: [],
      dxfOffsetXMm: L + 600,
      dxfOffsetYMm: W + 600,
    },
    {
      id: "prerez",
      title: "PREREZ A-A",
      subtitle: longitudinalSection ? "Vzdolžni prerez" : "Prečni prerez",
      boxX: prerezOriginX - padBox,
      boxY: prerezOriginY - prerezH - padBox,
      boxW: prerezW + padBox * 2,
      boxH: prerezH + padBox * 2,
      originX: prerezOriginX,
      originY: prerezOriginY,
      modelSpanW: prerezModelW,
      modelSpanH: prerezModelH,
      rects: prerezRects,
      lines: prerezLines,
      dimensions: prerezDimensions,
      angles: [],
      dxfOffsetXMm: L + W + 1200,
      dxfOffsetYMm: W + 600,
    },
  ];

  const preset = PREDLOGE[project.templateId] ?? PREDLOGE.ograja;

  return {
    format: project.sheetFormat,
    sheetWidthMm,
    sheetHeightMm,
    marginLeftMm,
    marginTopMm,
    marginRightMm,
    marginBottomMm,
    scaleDenominator: scaleDen,
    scaleLabel: `1:${scaleDen}`,
    projectName: project.name.trim() || preset.defaultProjectName,
    templateName: preset.name,
    material: project.material.trim() || preset.defaultMaterial,
    dateSl: formatSlDate(project.updatedAt),
    authorNote: project.authorNote,
    views,
  };
}

export function computeCadProject(project: ProjectData): CadComputationResult {
  const cleanDims = sanitizeDimensions(project.dimensions, project.templateId);
  const parts = generatePartsForTemplate(project.templateId, cleanDims);
  const bom = aggregateBom(parts, project.material);
  const sheet = buildTechnicalSheet(project, cleanDims, parts);

  let skupnaDolzinaMm = 0;
  let skupnaPovrsinaMm2 = 0;
  let skupajDelov = 0;

  for (const item of bom) {
    skupajDelov += item.kolicina;
    if (item.kategorija === "plosca") {
      skupnaPovrsinaMm2 += item.dolzinaMm * item.sirinaMm * item.kolicina;
    } else {
      skupnaDolzinaMm += item.dolzinaMm * item.kolicina;
    }
  }

  return {
    parts,
    bom,
    summary: {
      skupajDelov,
      razlicnihPozicij: bom.length,
      skupnaDolzinaProfilovM: Math.round((skupnaDolzinaMm / 1000) * 100) / 100,
      skupnaPovrsinaPloscM2: Math.round((skupnaPovrsinaMm2 / 1_000_000) * 100) / 100,
      gabaritTekst: `${formatMmValue(cleanDims.lengthMm)} × ${formatMmValue(
        cleanDims.widthMm
      )} × ${formatMmValue(cleanDims.heightMm)} mm`,
    },
    sheet,
  };
}
