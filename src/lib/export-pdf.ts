import { PDFDocument, PDFFont, PDFPage, rgb, degrees } from "pdf-lib";
import fontkit from "@pdf-lib/fontkit";
import {
  CadComputationResult,
  DimensionAnnotation2D,
  TechnicalSheetData,
  View2DData,
} from "./types";
import { formatDecimalSl } from "./presets";

export const MM_TO_PT = 72 / 25.4;

function drawFilledTriangle(
  page: PDFPage,
  sheetH: number,
  tipX: number,
  tipY: number,
  dirX: number,
  dirY: number,
  color = rgb(0.11, 0.3, 0.85)
) {
  const lenMm = 2.3;
  const halfW = 0.48;
  const baseX = tipX + dirX * lenMm;
  const baseY = tipY + dirY * lenMm;
  const perpX = -dirY * halfW;
  const perpY = dirX * halfW;

  const p1x = tipX * MM_TO_PT;
  const p1y = (sheetH - tipY) * MM_TO_PT;
  const p2x = (baseX + perpX) * MM_TO_PT;
  const p2y = (sheetH - (baseY + perpY)) * MM_TO_PT;
  const p3x = (baseX - perpX) * MM_TO_PT;
  const p3y = (sheetH - (baseY - perpY)) * MM_TO_PT;

  // Narišemo zapolnjeno puščico kot pahljačo gostih črt in obris (100 % združljivo z vsemi PDF pregledovalniki)
  for (let t = 0; t <= 1; t += 0.2) {
    const mx = p2x + (p3x - p2x) * t;
    const my = p2y + (p3y - p2y) * t;
    page.drawLine({
      start: { x: p1x, y: p1y },
      end: { x: mx, y: my },
      thickness: 0.22 * MM_TO_PT,
      color,
    });
  }
}

function drawDimensionPdf(
  page: PDFPage,
  sheetH: number,
  dim: DimensionAnnotation2D,
  fontBold: PDFFont
) {
  const blue = rgb(0.11, 0.3, 0.85);
  const white = rgb(1, 1, 1);

  if (dim.orientation === "horizontal") {
    const xLeft = Math.min(dim.x1, dim.x2);
    const xRight = Math.max(dim.x1, dim.x2);
    const span = xRight - xLeft;
    if (span < 0.4) return;
    const baseY = dim.y1;
    const dimY = baseY + dim.offsetMm;
    const sign = dim.offsetMm >= 0 ? 1 : -1;
    const extStart = baseY + sign * 1.0;
    const extEnd = dimY + sign * 1.6;

    page.drawLine({
      start: { x: xLeft * MM_TO_PT, y: (sheetH - extStart) * MM_TO_PT },
      end: { x: xLeft * MM_TO_PT, y: (sheetH - extEnd) * MM_TO_PT },
      thickness: 0.18 * MM_TO_PT,
      color: blue,
    });
    page.drawLine({
      start: { x: xRight * MM_TO_PT, y: (sheetH - extStart) * MM_TO_PT },
      end: { x: xRight * MM_TO_PT, y: (sheetH - extEnd) * MM_TO_PT },
      thickness: 0.18 * MM_TO_PT,
      color: blue,
    });

    const outside = span < 5.5;
    const lx1 = outside ? xLeft - 4.2 : xLeft;
    const lx2 = outside ? xRight + 4.2 : xRight;
    page.drawLine({
      start: { x: lx1 * MM_TO_PT, y: (sheetH - dimY) * MM_TO_PT },
      end: { x: lx2 * MM_TO_PT, y: (sheetH - dimY) * MM_TO_PT },
      thickness: 0.22 * MM_TO_PT,
      color: blue,
    });

    if (outside) {
      drawFilledTriangle(page, sheetH, xLeft, dimY, -1, 0, blue);
      drawFilledTriangle(page, sheetH, xRight, dimY, 1, 0, blue);
    } else {
      drawFilledTriangle(page, sheetH, xLeft, dimY, 1, 0, blue);
      drawFilledTriangle(page, sheetH, xRight, dimY, -1, 0, blue);
    }

    const fontSizePt = 2.45 * MM_TO_PT;
    const textWidthPt = fontBold.widthOfTextAtSize(dim.text, fontSizePt);
    const midXPt = ((xLeft + xRight) / 2) * MM_TO_PT;
    const baselineYPt = (sheetH - (dimY - 0.85)) * MM_TO_PT;

    page.drawRectangle({
      x: midXPt - textWidthPt / 2 - 1.5,
      y: baselineYPt - 1,
      width: textWidthPt + 3,
      height: fontSizePt + 2,
      color: white,
    });
    page.drawText(dim.text, {
      x: midXPt - textWidthPt / 2,
      y: baselineYPt,
      size: fontSizePt,
      font: fontBold,
      color: blue,
    });
  } else {
    const yTop = Math.min(dim.y1, dim.y2);
    const yBottom = Math.max(dim.y1, dim.y2);
    const span = yBottom - yTop;
    if (span < 0.4) return;
    const baseX = dim.x1;
    const dimX = baseX + dim.offsetMm;
    const sign = dim.offsetMm >= 0 ? 1 : -1;
    const extStart = baseX + sign * 1.0;
    const extEnd = dimX + sign * 1.6;

    page.drawLine({
      start: { x: extStart * MM_TO_PT, y: (sheetH - yTop) * MM_TO_PT },
      end: { x: extEnd * MM_TO_PT, y: (sheetH - yTop) * MM_TO_PT },
      thickness: 0.18 * MM_TO_PT,
      color: blue,
    });
    page.drawLine({
      start: { x: extStart * MM_TO_PT, y: (sheetH - yBottom) * MM_TO_PT },
      end: { x: extEnd * MM_TO_PT, y: (sheetH - yBottom) * MM_TO_PT },
      thickness: 0.18 * MM_TO_PT,
      color: blue,
    });

    const outside = span < 5.5;
    const ly1 = outside ? yTop - 4.2 : yTop;
    const ly2 = outside ? yBottom + 4.2 : yBottom;
    page.drawLine({
      start: { x: dimX * MM_TO_PT, y: (sheetH - ly1) * MM_TO_PT },
      end: { x: dimX * MM_TO_PT, y: (sheetH - ly2) * MM_TO_PT },
      thickness: 0.22 * MM_TO_PT,
      color: blue,
    });

    if (outside) {
      drawFilledTriangle(page, sheetH, dimX, yTop, 0, -1, blue);
      drawFilledTriangle(page, sheetH, dimX, yBottom, 0, 1, blue);
    } else {
      drawFilledTriangle(page, sheetH, dimX, yTop, 0, 1, blue);
      drawFilledTriangle(page, sheetH, dimX, yBottom, 0, -1, blue);
    }

    const fontSizePt = 2.45 * MM_TO_PT;
    const textWidthPt = fontBold.widthOfTextAtSize(dim.text, fontSizePt);
    const midYPt = (sheetH - (yTop + yBottom) / 2) * MM_TO_PT;
    const textXPt = (dimX - 0.9) * MM_TO_PT;

    page.drawText(dim.text, {
      x: textXPt,
      y: midYPt - textWidthPt / 2,
      size: fontSizePt,
      font: fontBold,
      color: blue,
      rotate: degrees(90),
    });
  }
}

function drawViewPdf(
  page: PDFPage,
  sheetH: number,
  view: View2DData,
  fontReg: PDFFont,
  fontBold: PDFFont
) {
  const ink = rgb(0.06, 0.09, 0.16);
  const slate = rgb(0.39, 0.45, 0.55);
  const cyan = rgb(0.01, 0.52, 0.78);
  const red = rgb(0.86, 0.15, 0.15);

  const labelY = Math.max(14, view.originY - (view.boxH - 24) - 10.5);
  const isNarrowPdf = view.boxW < 50;
  page.drawText(`${view.title}`, {
    x: view.originX * MM_TO_PT,
    y: (sheetH - labelY) * MM_TO_PT,
    size: (isNarrowPdf ? 2.3 : 2.7) * MM_TO_PT,
    font: fontBold,
    color: ink,
  });
  if (!isNarrowPdf) {
    const titleW = fontBold.widthOfTextAtSize(`${view.title} `, 2.7 * MM_TO_PT);
    page.drawText(`(${view.subtitle})`, {
      x: view.originX * MM_TO_PT + titleW,
      y: (sheetH - labelY) * MM_TO_PT,
      size: 2.1 * MM_TO_PT,
      font: fontReg,
      color: slate,
    });
  }

  for (const r of view.rects) {
    const rx = r.x * MM_TO_PT;
    const ry = (sheetH - (r.y + r.h)) * MM_TO_PT;
    const rw = Math.max(0.15, r.w) * MM_TO_PT;
    const rh = Math.max(0.15, r.h) * MM_TO_PT;

    if (r.kind === "hidden") {
      page.drawRectangle({
        x: rx,
        y: ry,
        width: rw,
        height: rh,
        borderColor: slate,
        borderWidth: 0.2 * MM_TO_PT,
        borderDashArray: [1.5 * MM_TO_PT, 1.0 * MM_TO_PT],
      });
    } else if (r.kind === "filled-cut") {
      page.drawRectangle({
        x: rx,
        y: ry,
        width: rw,
        height: rh,
        color: rgb(0.94, 0.96, 1.0),
        borderColor: ink,
        borderWidth: 0.48 * MM_TO_PT,
      });
    } else {
      page.drawRectangle({
        x: rx,
        y: ry,
        width: rw,
        height: rh,
        borderColor: ink,
        borderWidth: 0.42 * MM_TO_PT,
      });
    }
  }

  for (const ln of view.lines) {
    const start = { x: ln.x1 * MM_TO_PT, y: (sheetH - ln.y1) * MM_TO_PT };
    const end = { x: ln.x2 * MM_TO_PT, y: (sheetH - ln.y2) * MM_TO_PT };

    if (ln.kind === "hatch") {
      page.drawLine({
        start,
        end,
        thickness: 0.15 * MM_TO_PT,
        color: rgb(0.25, 0.3, 0.38),
      });
    } else if (ln.kind === "center") {
      page.drawLine({
        start,
        end,
        thickness: 0.18 * MM_TO_PT,
        color: cyan,
        dashArray: [4 * MM_TO_PT, 1.2 * MM_TO_PT, 0.8 * MM_TO_PT, 1.2 * MM_TO_PT],
      });
    } else if (ln.kind === "section-plane") {
      page.drawLine({
        start,
        end,
        thickness: 0.32 * MM_TO_PT,
        color: red,
        dashArray: [5 * MM_TO_PT, 1.4 * MM_TO_PT, 1 * MM_TO_PT, 1.4 * MM_TO_PT],
      });
      page.drawText("A", {
        x: (ln.x1 + 1.2) * MM_TO_PT,
        y: (sheetH - (ln.y1 + 2.2)) * MM_TO_PT,
        size: 2.5 * MM_TO_PT,
        font: fontBold,
        color: red,
      });
      page.drawText("A", {
        x: (ln.x2 + 1.2) * MM_TO_PT,
        y: (sheetH - (ln.y2 - 0.6)) * MM_TO_PT,
        size: 2.5 * MM_TO_PT,
        font: fontBold,
        color: red,
      });
    } else if (ln.kind === "hidden") {
      page.drawLine({
        start,
        end,
        thickness: 0.2 * MM_TO_PT,
        color: slate,
        dashArray: [1.5 * MM_TO_PT, 1.0 * MM_TO_PT],
      });
    } else {
      page.drawLine({
        start,
        end,
        thickness: 0.42 * MM_TO_PT,
        color: ink,
      });
    }
  }

  for (const dim of view.dimensions) {
    drawDimensionPdf(page, sheetH, dim, fontBold);
  }

  for (const ang of view.angles) {
    const midRad = (-(ang.startDeg + ang.endDeg) * 0.5 * Math.PI) / 180;
    const tx = ang.cx + (ang.radiusMm + 3.2) * Math.cos(midRad);
    const ty = ang.cy + (ang.radiusMm + 3.2) * Math.sin(midRad);
    page.drawText(ang.text, {
      x: (tx - 2) * MM_TO_PT,
      y: (sheetH - ty) * MM_TO_PT,
      size: 2.3 * MM_TO_PT,
      font: fontBold,
      color: rgb(0.71, 0.33, 0.04),
    });
  }
}

function drawBorderAndTitleBlockPdf(
  page: PDFPage,
  sheet: TechnicalSheetData,
  fontReg: PDFFont,
  fontBold: PDFFont
) {
  const W = sheet.sheetWidthMm;
  const H = sheet.sheetHeightMm;
  const mL = sheet.marginLeftMm;
  const mT = sheet.marginTopMm;
  const mR = sheet.marginRightMm;
  const mB = sheet.marginBottomMm;
  const innerW = W - mL - mR;
  const innerH = H - mT - mB;
  const isA3 = sheet.format === "A3";

  const ink = rgb(0.06, 0.09, 0.16);
  const muted = rgb(0.3, 0.35, 0.43);
  const blue = rgb(0.11, 0.3, 0.85);

  // Notranji tehnični okvir ISO 5457
  page.drawRectangle({
    x: mL * MM_TO_PT,
    y: mB * MM_TO_PT,
    width: innerW * MM_TO_PT,
    height: innerH * MM_TO_PT,
    borderColor: ink,
    borderWidth: 0.65 * MM_TO_PT,
  });

  // Koordinatne cone ob robu: številke 1..6/8 zgoraj, črke A, B, C, D desno in levo
  const zoneCols = isA3 ? 8 : 6;
  for (let i = 0; i < zoneCols; i++) {
    const segW = innerW / zoneCols;
    const cx = mL + segW * (i + 0.5);
    page.drawText(`${i + 1}`, {
      x: (cx - 1.2) * MM_TO_PT,
      y: (H - (mT - 2.2)) * MM_TO_PT,
      size: 3.0 * MM_TO_PT,
      font: fontBold,
      color: muted,
    });
  }
  const zoneRows = ["A", "B", "C", "D"];
  for (let r = 0; r < zoneRows.length; r++) {
    const segH = innerH / zoneRows.length;
    const cy = mT + segH * (r + 0.5);
    // Desna stran
    page.drawText(zoneRows[r], {
      x: (W - mR + 2.8) * MM_TO_PT,
      y: (H - (cy + 1.1)) * MM_TO_PT,
      size: 3.2 * MM_TO_PT,
      font: fontBold,
      color: muted,
    });
    // Leva stran
    page.drawText(zoneRows[r], {
      x: (mL - 5.2) * MM_TO_PT,
      y: (H - (cy + 1.1)) * MM_TO_PT,
      size: 3.2 * MM_TO_PT,
      font: fontBold,
      color: muted,
    });
  }

  // Kontrolno merilno ravnilo 0 - 50 mm v točnem merilu 1:1 na papirju!
  const rulerX = mL + 4;
  const rulerY = H - mB - 3.2;
  page.drawLine({
    start: { x: rulerX * MM_TO_PT, y: (H - rulerY) * MM_TO_PT },
    end: { x: (rulerX + 50) * MM_TO_PT, y: (H - rulerY) * MM_TO_PT },
    thickness: 0.35 * MM_TO_PT,
    color: ink,
  });
  for (let mm = 0; mm <= 50; mm += 10) {
    const tx = rulerX + mm;
    page.drawLine({
      start: { x: tx * MM_TO_PT, y: (H - (rulerY - 1.8)) * MM_TO_PT },
      end: { x: tx * MM_TO_PT, y: (H - rulerY) * MM_TO_PT },
      thickness: 0.28 * MM_TO_PT,
      color: ink,
    });
    page.drawText(`${mm}`, {
      x: (tx - 1.1) * MM_TO_PT,
      y: (H - (rulerY - 2.3)) * MM_TO_PT,
      size: 1.9 * MM_TO_PT,
      font: fontReg,
      color: muted,
    });
  }
  page.drawText("Kontrolno ravnilo tiska 0–50 mm (tiskaj v merilu 100 % / Dejanska velikost)", {
    x: rulerX * MM_TO_PT,
    y: (H - (rulerY + 2.3)) * MM_TO_PT,
    size: 1.85 * MM_TO_PT,
    font: fontReg,
    color: muted,
  });

  // Glava risbe spodaj desno
  const tbW = isA3 ? 170 : 145;
  const tbH = isA3 ? 36 : 33;
  const tbX = W - mR - tbW;
  const tbY = H - mB - tbH;

  page.drawRectangle({
    x: tbX * MM_TO_PT,
    y: mB * MM_TO_PT,
    width: tbW * MM_TO_PT,
    height: tbH * MM_TO_PT,
    color: rgb(0.97, 0.98, 0.99),
    borderColor: ink,
    borderWidth: 0.55 * MM_TO_PT,
  });

  const r1 = tbY + tbH * 0.34;
  const r2 = tbY + tbH * 0.68;
  const c1 = tbX + tbW * 0.56;
  const c2 = tbX + tbW * 0.78;

  page.drawLine({
    start: { x: tbX * MM_TO_PT, y: (H - r1) * MM_TO_PT },
    end: { x: (tbX + tbW) * MM_TO_PT, y: (H - r1) * MM_TO_PT },
    thickness: 0.3 * MM_TO_PT,
    color: ink,
  });
  page.drawLine({
    start: { x: tbX * MM_TO_PT, y: (H - r2) * MM_TO_PT },
    end: { x: (tbX + tbW) * MM_TO_PT, y: (H - r2) * MM_TO_PT },
    thickness: 0.3 * MM_TO_PT,
    color: ink,
  });
  page.drawLine({
    start: { x: c1 * MM_TO_PT, y: (H - r1) * MM_TO_PT },
    end: { x: c1 * MM_TO_PT, y: mB * MM_TO_PT },
    thickness: 0.3 * MM_TO_PT,
    color: ink,
  });
  page.drawLine({
    start: { x: c2 * MM_TO_PT, y: (H - tbY) * MM_TO_PT },
    end: { x: c2 * MM_TO_PT, y: mB * MM_TO_PT },
    thickness: 0.3 * MM_TO_PT,
    color: ink,
  });

  const drawCellText = (
    text: string,
    xMm: number,
    yMm: number,
    sizeMm: number,
    bold = false,
    color = ink
  ) => {
    page.drawText(text, {
      x: xMm * MM_TO_PT,
      y: (H - yMm) * MM_TO_PT,
      size: sizeMm * MM_TO_PT,
      font: bold ? fontBold : fontReg,
      color,
    });
  };

  drawCellText("NAZIV PROJEKTA / IZDELKA", tbX + 2.5, tbY + 3.2, 1.85, false, muted);
  drawCellText(sheet.projectName.slice(0, 44), tbX + 2.5, tbY + 8.6, 3.2, true, ink);

  drawCellText("MERILO / FORMAT", c2 + 2.2, tbY + 3.2, 1.85, false, muted);
  drawCellText(`${sheet.scaleLabel} • ${sheet.format}`, c2 + 2.2, tbY + 8.6, 3.1, true, blue);

  drawCellText("MATERIAL", tbX + 2.5, r1 + 3.1, 1.85, false, muted);
  drawCellText(sheet.material.slice(0, 42), tbX + 2.5, r1 + 7.8, 2.35, true, ink);

  drawCellText("PREDLOGA / ENOTA", c1 + 2.2, r1 + 3.1, 1.85, false, muted);
  drawCellText(`${sheet.templateName} (mm)`, c1 + 2.2, r1 + 7.8, 2.35, true, ink);

  drawCellText("DATUM", c2 + 2.2, r1 + 3.1, 1.85, false, muted);
  drawCellText(sheet.dateSl, c2 + 2.2, r1 + 7.8, 2.45, true, ink);

  drawCellText("OPOMBA ZA MONTAŽO", tbX + 2.5, r2 + 3.1, 1.85, false, muted);
  drawCellText(
    (sheet.authorNote || "Preveri mere na objektu pred razrezom.").slice(0, 46),
    tbX + 2.5,
    r2 + 7.8,
    2.2,
    false,
    muted
  );

  drawCellText("PROJEKCIJA", c1 + 2.2, r2 + 3.1, 1.85, false, muted);
  drawCellText("ISO-E (1. kvadrant)", c1 + 2.2, r2 + 7.8, 2.2, true, ink);

  drawCellText("Risba Studio", c2 + 2.2, r2 + 4.3, 2.55, true, ink);
  drawCellText("Made by Markec", c2 + 2.2, r2 + 8.2, 2.1, true, blue);
}

function drawBomPagePdf(
  pdfDoc: PDFDocument,
  calc: CadComputationResult,
  fontReg: PDFFont,
  fontBold: PDFFont
) {
  const sheet = calc.sheet;
  const W = sheet.sheetWidthMm;
  const H = sheet.sheetHeightMm;
  const page = pdfDoc.addPage([W * MM_TO_PT, H * MM_TO_PT]);

  const ink = rgb(0.06, 0.09, 0.16);
  const muted = rgb(0.35, 0.4, 0.48);
  const blue = rgb(0.11, 0.3, 0.85);

  const mL = 20;
  const mR = 10;
  const mT = 10;
  const mB = 10;
  const innerW = W - mL - mR;
  const innerH = H - mT - mB;

  page.drawRectangle({
    x: mL * MM_TO_PT,
    y: mB * MM_TO_PT,
    width: innerW * MM_TO_PT,
    height: innerH * MM_TO_PT,
    borderColor: ink,
    borderWidth: 0.6 * MM_TO_PT,
  });

  const write = (
    txt: string,
    xMm: number,
    yMm: number,
    sizeMm: number,
    bold = false,
    color = ink
  ) => {
    page.drawText(txt, {
      x: xMm * MM_TO_PT,
      y: (H - yMm) * MM_TO_PT,
      size: sizeMm * MM_TO_PT,
      font: bold ? fontBold : fontReg,
      color,
    });
  };

  write(
    `KOSOVNICA IN REZALNI SEZNAM — ${sheet.projectName}`,
    mL + 5,
    mT + 8,
    4.0,
    true,
    ink
  );
  write(
    `Predloga: ${sheet.templateName}   |   Material: ${sheet.material}   |   Gabarit: ${calc.summary.gabaritTekst}   |   Datum: ${sheet.dateSl}`,
    mL + 5,
    mT + 14,
    2.5,
    false,
    muted
  );

  // Glava tabele
  const cols = [
    { label: "Poz.", x: mL + 5 },
    { label: "Naziv elementa", x: mL + 22 },
    { label: "Prerez / plošča", x: mL + 84 },
    { label: "Rezalna dolžina (mm)", x: mL + 138 },
    { label: "Širina × deb. (mm)", x: mL + 180 },
    { label: "Kol.", x: mL + 218 },
    { label: "Koti reza (L / D)", x: mL + 233 },
  ];

  let curY = mT + 23;
  page.drawRectangle({
    x: (mL + 3) * MM_TO_PT,
    y: (H - (curY + 2.2)) * MM_TO_PT,
    width: (innerW - 6) * MM_TO_PT,
    height: 7 * MM_TO_PT,
    color: rgb(0.93, 0.95, 0.98),
  });

  for (const col of cols) {
    write(col.label, col.x, curY, 2.45, true, ink);
  }
  curY += 8;

  for (const item of calc.bom) {
    if (curY > H - mB - 24) break;
    write(item.oznaka, cols[0].x, curY, 2.5, true, blue);
    write(item.naziv.slice(0, 32), cols[1].x, curY, 2.45, false, ink);
    write(item.specifikacija.slice(0, 28), cols[2].x, curY, 2.35, false, muted);
    write(`${item.dolzinaMm} mm`, cols[3].x, curY, 2.55, true, ink);
    write(`${item.sirinaMm} × ${item.debelinaMm} mm`, cols[4].x, curY, 2.4, false, ink);
    write(`${item.kolicina} kos`, cols[5].x, curY, 2.55, true, ink);
    write(
      `${item.kotRezaLeviDeg}° / ${item.kotRezaDesniDeg}° (${item.oblikaReza})`,
      cols[6].x,
      curY,
      2.35,
      false,
      ink
    );

    page.drawLine({
      start: { x: (mL + 3) * MM_TO_PT, y: (H - (curY + 2.4)) * MM_TO_PT },
      end: { x: (W - mR - 3) * MM_TO_PT, y: (H - (curY + 2.4)) * MM_TO_PT },
      thickness: 0.15 * MM_TO_PT,
      color: rgb(0.85, 0.88, 0.92),
    });
    curY += 7.2;
  }

  // Povzetek količin spodaj (brez cen!)
  const sumY = H - mB - 8;
  write(
    `Skupaj kosov: ${calc.summary.skupajDelov} kos   |   Skupna dolžina profilov: ${formatDecimalSl(
      calc.summary.skupnaDolzinaProfilovM
    )} m   |   Skupna površina plošč: ${formatDecimalSl(
      calc.summary.skupnaPovrsinaPloscM2
    )} m²`,
    mL + 5,
    sumY,
    2.6,
    true,
    ink
  );
  write("Risba Studio • Made by Markec", W - mR - 48, sumY, 2.5, true, blue);
}

export async function generateTrueScalePdfBytes(
  calc: CadComputationResult,
  fontRegularBytes: Uint8Array | ArrayBuffer,
  fontBoldBytes: Uint8Array | ArrayBuffer
): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.create();
  pdfDoc.registerFontkit(fontkit);

  const fontReg = await pdfDoc.embedFont(fontRegularBytes, { subset: true });
  const fontBold = await pdfDoc.embedFont(fontBoldBytes, { subset: true });

  const sheet = calc.sheet;
  const pageWidthPt = sheet.sheetWidthMm * MM_TO_PT;
  const pageHeightPt = sheet.sheetHeightMm * MM_TO_PT;

  pdfDoc.setTitle(`${sheet.projectName} - Risba Studio`);
  pdfDoc.setAuthor("Risba Studio • Made by Markec");
  pdfDoc.setSubject(`Tehnična risba ${sheet.scaleLabel} (${sheet.format}) v mm`);
  pdfDoc.setCreator("Risba Studio (Made by Markec)");

  // Stran 1: Tehnična risba v točnem milimetrskem merilu
  const page1 = pdfDoc.addPage([pageWidthPt, pageHeightPt]);
  drawBorderAndTitleBlockPdf(page1, sheet, fontReg, fontBold);
  for (const view of sheet.views) {
    drawViewPdf(page1, sheet.sheetHeightMm, view, fontReg, fontBold);
  }

  // Stran 2: Kosovnica in rezalni seznam s koti reza
  drawBomPagePdf(pdfDoc, calc, fontReg, fontBold);

  return pdfDoc.save();
}
