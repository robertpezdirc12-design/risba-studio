import {
  AngleAnnotation2D,
  DimensionAnnotation2D,
  TechnicalSheetData,
  View2DData,
  ViewFocus,
} from "./types";

export interface SheetRenderOptions {
  focusView?: ViewFocus;
  showDimensions?: boolean;
  showCenterlines?: boolean;
  showHatching?: boolean;
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function arrowPolygonPoints(
  tipX: number,
  tipY: number,
  dirX: number,
  dirY: number,
  lenMm = 2.3,
  halfWidthMm = 0.48
): string {
  const baseX = tipX + dirX * lenMm;
  const baseY = tipY + dirY * lenMm;
  const perpX = -dirY * halfWidthMm;
  const perpY = dirX * halfWidthMm;
  const p1 = `${tipX.toFixed(2)},${tipY.toFixed(2)}`;
  const p2 = `${(baseX + perpX).toFixed(2)},${(baseY + perpY).toFixed(2)}`;
  const p3 = `${(baseX - perpX).toFixed(2)},${(baseY - perpY).toFixed(2)}`;
  return `${p1} ${p2} ${p3}`;
}

function renderDimensionSvg(dim: DimensionAnnotation2D): string {
  const parts: string[] = [];
  const color = "#1d4ed8";

  if (dim.orientation === "horizontal") {
    const xLeft = Math.min(dim.x1, dim.x2);
    const xRight = Math.max(dim.x1, dim.x2);
    const span = xRight - xLeft;
    if (span < 0.4) return "";
    const baseY = dim.y1;
    const dimY = baseY + dim.offsetMm;
    const sign = dim.offsetMm >= 0 ? 1 : -1;
    const extStart = baseY + sign * 1.0;
    const extEnd = dimY + sign * 1.6;

    // Pomožni kotirni črti
    parts.push(
      `<line x1="${xLeft.toFixed(2)}" y1="${extStart.toFixed(2)}" x2="${xLeft.toFixed(
        2
      )}" y2="${extEnd.toFixed(2)}" stroke="${color}" stroke-width="0.18" />`
    );
    parts.push(
      `<line x1="${xRight.toFixed(2)}" y1="${extStart.toFixed(2)}" x2="${xRight.toFixed(
        2
      )}" y2="${extEnd.toFixed(2)}" stroke="${color}" stroke-width="0.18" />`
    );

    // Glavna kotirna črta
    const outsideArrows = span < 5.5;
    const lineX1 = outsideArrows ? xLeft - 4.2 : xLeft;
    const lineX2 = outsideArrows ? xRight + 4.2 : xRight;
    parts.push(
      `<line x1="${lineX1.toFixed(2)}" y1="${dimY.toFixed(2)}" x2="${lineX2.toFixed(
        2
      )}" y2="${dimY.toFixed(2)}" stroke="${color}" stroke-width="0.22" />`
    );

    // Puščici na obeh koncih
    if (outsideArrows) {
      parts.push(
        `<polygon points="${arrowPolygonPoints(xLeft, dimY, -1, 0)}" fill="${color}" />`
      );
      parts.push(
        `<polygon points="${arrowPolygonPoints(xRight, dimY, 1, 0)}" fill="${color}" />`
      );
    } else {
      parts.push(
        `<polygon points="${arrowPolygonPoints(xLeft, dimY, 1, 0)}" fill="${color}" />`
      );
      parts.push(
        `<polygon points="${arrowPolygonPoints(xRight, dimY, -1, 0)}" fill="${color}" />`
      );
    }

    // Besedilo kote nad črto z belim podložnim okvirčkom za berljivost (večje za berljivost pri 100 %)
    const midX = (xLeft + xRight) / 2;
    const textY = dimY - 1.0;
    const estW = Math.max(7, dim.text.length * 2.0);
    parts.push(
      `<rect x="${(midX - estW / 2).toFixed(2)}" y="${(textY - 3.0).toFixed(
        2
      )}" width="${estW.toFixed(2)}" height="3.3" fill="#ffffff" fill-opacity="0.95" />`
    );
    parts.push(
      `<text x="${midX.toFixed(2)}" y="${textY.toFixed(
        2
      )}" text-anchor="middle" font-family="DejaVu Sans, Inter, Arial, sans-serif" font-size="3.1" font-weight="700" fill="${color}">${escapeXml(
        dim.text
      )}</text>`
    );
  } else {
    const yTop = Math.min(dim.y1, dim.y2);
    const yBottom = Math.max(dim.y1, dim.y2);
    const span = yBottom - yTop;
    if (span < 0.4) return "";
    const baseX = dim.x1;
    const dimX = baseX + dim.offsetMm;
    const sign = dim.offsetMm >= 0 ? 1 : -1;
    const extStart = baseX + sign * 1.0;
    const extEnd = dimX + sign * 1.6;

    parts.push(
      `<line x1="${extStart.toFixed(2)}" y1="${yTop.toFixed(2)}" x2="${extEnd.toFixed(
        2
      )}" y2="${yTop.toFixed(2)}" stroke="${color}" stroke-width="0.18" />`
    );
    parts.push(
      `<line x1="${extStart.toFixed(2)}" y1="${yBottom.toFixed(2)}" x2="${extEnd.toFixed(
        2
      )}" y2="${yBottom.toFixed(2)}" stroke="${color}" stroke-width="0.18" />`
    );

    const outsideArrows = span < 5.5;
    const lineY1 = outsideArrows ? yTop - 4.2 : yTop;
    const lineY2 = outsideArrows ? yBottom + 4.2 : yBottom;
    parts.push(
      `<line x1="${dimX.toFixed(2)}" y1="${lineY1.toFixed(2)}" x2="${dimX.toFixed(
        2
      )}" y2="${lineY2.toFixed(2)}" stroke="${color}" stroke-width="0.22" />`
    );

    if (outsideArrows) {
      parts.push(
        `<polygon points="${arrowPolygonPoints(dimX, yTop, 0, -1)}" fill="${color}" />`
      );
      parts.push(
        `<polygon points="${arrowPolygonPoints(dimX, yBottom, 0, 1)}" fill="${color}" />`
      );
    } else {
      parts.push(
        `<polygon points="${arrowPolygonPoints(dimX, yTop, 0, 1)}" fill="${color}" />`
      );
      parts.push(
        `<polygon points="${arrowPolygonPoints(dimX, yBottom, 0, -1)}" fill="${color}" />`
      );
    }

    const midY = (yTop + yBottom) / 2;
    const textX = dimX - 1.1;
    const estW = Math.max(7, dim.text.length * 2.0);
    parts.push(
      `<g transform="translate(${textX.toFixed(2)}, ${midY.toFixed(2)}) rotate(-90)">` +
        `<rect x="${(-estW / 2).toFixed(
          2
        )}" y="-3.0" width="${estW.toFixed(2)}" height="3.3" fill="#ffffff" fill-opacity="0.95" />` +
        `<text x="0" y="0" text-anchor="middle" font-family="DejaVu Sans, Inter, Arial, sans-serif" font-size="3.1" font-weight="700" fill="${color}">${escapeXml(
          dim.text
        )}</text>` +
        `</g>`
    );
  }

  return parts.join("\n");
}

function renderAngleSvg(ang: AngleAnnotation2D): string {
  const r = ang.radiusMm;
  const startRad = (-ang.startDeg * Math.PI) / 180;
  const endRad = (-ang.endDeg * Math.PI) / 180;
  const x1 = ang.cx + r * Math.cos(startRad);
  const y1 = ang.cy + r * Math.sin(startRad);
  const x2 = ang.cx + r * Math.cos(endRad);
  const y2 = ang.cy + r * Math.sin(endRad);
  const midRad = (-(ang.startDeg + ang.endDeg) * 0.5 * Math.PI) / 180;
  const tx = ang.cx + (r + 3.4) * Math.cos(midRad);
  const ty = ang.cy + (r + 3.4) * Math.sin(midRad);
  const color = "#b45309";

  return [
    `<path d="M ${x1.toFixed(2)} ${y1.toFixed(2)} A ${r.toFixed(2)} ${r.toFixed(
      2
    )} 0 0 0 ${x2.toFixed(2)} ${y2.toFixed(
      2
    )}" fill="none" stroke="${color}" stroke-width="0.22" />`,
    `<line x1="${ang.cx.toFixed(2)}" y1="${ang.cy.toFixed(2)}" x2="${(
      ang.cx +
      (r + 1.5) * Math.cos(endRad)
    ).toFixed(2)}" y2="${(ang.cy + (r + 1.5) * Math.sin(endRad)).toFixed(
      2
    )}" stroke="${color}" stroke-width="0.18" stroke-dasharray="1.2,0.8" />`,
    `<text x="${tx.toFixed(2)}" y="${ty.toFixed(
      2
    )}" text-anchor="middle" font-family="DejaVu Sans, Inter, Arial, sans-serif" font-size="2.9" font-weight="700" fill="${color}">${escapeXml(
      ang.text
    )}</text>`,
  ].join("\n");
}

function renderSingleViewSvg(view: View2DData, opts: Required<SheetRenderOptions>): string {
  const out: string[] = [];

  // Naslov pogleda nad risbo — ozki pogledi (stranski/prerez) brez podnaslova, da se ne prekrivajo
  const labelX = view.originX;
  const labelY = view.boxY + 3;
  const isNarrow = view.boxW < 80;
  if (isNarrow) {
    out.push(
      `<text x="${labelX.toFixed(2)}" y="${Math.max(14, labelY).toFixed(
        2
      )}" font-family="DejaVu Sans, Inter, Arial, sans-serif" font-size="2.8" font-weight="700" fill="#0f172a">${escapeXml(
        view.title
      )}</text>`
    );
  } else {
    out.push(
      `<text x="${labelX.toFixed(2)}" y="${Math.max(14, labelY).toFixed(
        2
      )}" font-family="DejaVu Sans, Inter, Arial, sans-serif" font-size="3.3" font-weight="700" fill="#0f172a">${escapeXml(
        view.title
      )} <tspan x="${labelX.toFixed(2)}" dy="5" font-weight="400" font-size="2.6" fill="#475569">(${escapeXml(
        view.subtitle
      )})</tspan></text>`
    );
  }

  // Pravokotniki geometrije
  for (const r of view.rects) {
    if (r.kind === "hidden") {
      out.push(
        `<rect x="${r.x.toFixed(2)}" y="${r.y.toFixed(2)}" width="${Math.max(
          0.12,
          r.w
        ).toFixed(2)}" height="${Math.max(0.12, r.h).toFixed(
          2
        )}" fill="none" stroke="#64748b" stroke-width="0.2" stroke-dasharray="1.6,1.0" />`
      );
    } else if (r.kind === "filled-cut") {
      out.push(
        `<rect x="${r.x.toFixed(2)}" y="${r.y.toFixed(2)}" width="${Math.max(
          0.15,
          r.w
        ).toFixed(2)}" height="${Math.max(0.15, r.h).toFixed(
          2
        )}" fill="#eff6ff" fill-opacity="0.55" stroke="#0f172a" stroke-width="0.48" />`
      );
    } else {
      out.push(
        `<rect x="${r.x.toFixed(2)}" y="${r.y.toFixed(2)}" width="${Math.max(
          0.15,
          r.w
        ).toFixed(2)}" height="${Math.max(0.15, r.h).toFixed(
          2
        )}" fill="#f8fafc" fill-opacity="0.3" stroke="#0f172a" stroke-width="0.42" />`
      );
    }
  }

  // Črte (šrafura, središčnice, prerezna ravnina, vidni robovi)
  for (const ln of view.lines) {
    if (ln.kind === "hatch") {
      if (!opts.showHatching) continue;
      out.push(
        `<line x1="${ln.x1.toFixed(2)}" y1="${ln.y1.toFixed(2)}" x2="${ln.x2.toFixed(
          2
        )}" y2="${ln.y2.toFixed(2)}" stroke="#334155" stroke-width="0.16" />`
      );
    } else if (ln.kind === "center") {
      if (!opts.showCenterlines) continue;
      out.push(
        `<line x1="${ln.x1.toFixed(2)}" y1="${ln.y1.toFixed(2)}" x2="${ln.x2.toFixed(
          2
        )}" y2="${ln.y2.toFixed(
          2
        )}" stroke="#0284c7" stroke-width="0.18" stroke-dasharray="4.2,1.2,0.8,1.2" />`
      );
    } else if (ln.kind === "section-plane") {
      if (!opts.showCenterlines) continue;
      out.push(
        `<line x1="${ln.x1.toFixed(2)}" y1="${ln.y1.toFixed(2)}" x2="${ln.x2.toFixed(
          2
        )}" y2="${ln.y2.toFixed(
          2
        )}" stroke="#dc2626" stroke-width="0.32" stroke-dasharray="5.0,1.4,1.0,1.4" />`
      );
      // Oznaki prereza A - A
      out.push(
        `<text x="${(ln.x1 + 1.2).toFixed(2)}" y="${(ln.y1 + 2.2).toFixed(
          2
        )}" font-family="DejaVu Sans, Inter, Arial, sans-serif" font-size="2.6" font-weight="700" fill="#dc2626">A</text>`
      );
      out.push(
        `<text x="${(ln.x2 + 1.2).toFixed(2)}" y="${(ln.y2 - 0.6).toFixed(
          2
        )}" font-family="DejaVu Sans, Inter, Arial, sans-serif" font-size="2.6" font-weight="700" fill="#dc2626">A</text>`
      );
    } else if (ln.kind === "hidden") {
      out.push(
        `<line x1="${ln.x1.toFixed(2)}" y1="${ln.y1.toFixed(2)}" x2="${ln.x2.toFixed(
          2
        )}" y2="${ln.y2.toFixed(
          2
        )}" stroke="#64748b" stroke-width="0.2" stroke-dasharray="1.6,1.0" />`
      );
    } else {
      out.push(
        `<line x1="${ln.x1.toFixed(2)}" y1="${ln.y1.toFixed(2)}" x2="${ln.x2.toFixed(
          2
        )}" y2="${ln.y2.toFixed(2)}" stroke="#0f172a" stroke-width="0.42" />`
      );
    }
  }

  // Kotirne črte in koti
  if (opts.showDimensions) {
    for (const dim of view.dimensions) {
      out.push(renderDimensionSvg(dim));
    }
    for (const ang of view.angles) {
      out.push(renderAngleSvg(ang));
    }
  }

  return `<g data-view="${view.id}">\n${out.join("\n")}\n</g>`;
}

function renderTitleBlockAndBorderSvg(sheet: TechnicalSheetData): string {
  const W = sheet.sheetWidthMm;
  const H = sheet.sheetHeightMm;
  const mL = sheet.marginLeftMm;
  const mT = sheet.marginTopMm;
  const mR = sheet.marginRightMm;
  const mB = sheet.marginBottomMm;
  const innerW = W - mL - mR;
  const innerH = H - mT - mB;
  const isA3 = sheet.format === "A3";

  const out: string[] = [];

  // Zunanji rob lista (tanek) in notranji tehnični okvir ISO 5457 (0.65 mm)
  out.push(
    `<rect x="0" y="0" width="${W}" height="${H}" fill="#ffffff" stroke="#cbd5e1" stroke-width="0.25" />`
  );
  out.push(
    `<rect x="${mL}" y="${mT}" width="${innerW}" height="${innerH}" fill="none" stroke="#0f172a" stroke-width="0.65" />`
  );

  // Koordinatne cone ob robu (1..6 vodoravno, A..D navpično)
  const cols = isA3 ? 8 : 6;
  for (let i = 0; i < cols; i++) {
    const segW = innerW / cols;
    const cx = mL + segW * (i + 0.5);
    out.push(
      `<text x="${cx.toFixed(2)}" y="${(mT - 2.2).toFixed(
        2
      )}" text-anchor="middle" font-family="DejaVu Sans, Inter, Arial, sans-serif" font-size="3.0" font-weight="700" fill="#334155">${
        i + 1
      }</text>`
    );
    if (i > 0) {
      const tickX = mL + segW * i;
      out.push(
        `<line x1="${tickX.toFixed(2)}" y1="${mT - 3}" x2="${tickX.toFixed(
          2
        )}" y2="${mT}" stroke="#475569" stroke-width="0.2" />`
      );
    }
  }

  // Zaporedje črk A, B, C, D (navpične cone) — črka B mora biti vedno vidna
  const rows = ["A", "B", "C", "D"];
  for (let r = 0; r < rows.length; r++) {
    const segH = innerH / rows.length;
    const cy = mT + segH * (r + 0.5);
    // Desna stran (zunanji rob)
    out.push(
      `<text x="${(W - mR + 4).toFixed(2)}" y="${(cy + 1.1).toFixed(
        2
      )}" text-anchor="middle" font-family="DejaVu Sans, Inter, Arial, sans-serif" font-size="3.2" font-weight="700" fill="#334155">${
        rows[r]
      }</text>`
    );
    // Leva stran (zunanji rob, za zagotovitev vidljivosti B)
    out.push(
      `<text x="${(mL - 4).toFixed(2)}" y="${(cy + 1.1).toFixed(
        2
      )}" text-anchor="middle" font-family="DejaVu Sans, Inter, Arial, sans-serif" font-size="3.2" font-weight="700" fill="#334155">${
        rows[r]
      }</text>`
    );
  }

  // Kontrolno merilno ravnilo 0 - 50 mm na papirju (levo spodaj za preverjanje 100 % tiska!)
  const rulerX = mL + 4;
  const rulerY = H - mB - 3.2;
  out.push(
    `<line x1="${rulerX}" y1="${rulerY}" x2="${rulerX + 50}" y2="${rulerY}" stroke="#0f172a" stroke-width="0.35" />`
  );
  for (let mm = 0; mm <= 50; mm += 10) {
    const tx = rulerX + mm;
    out.push(
      `<line x1="${tx}" y1="${rulerY - 1.8}" x2="${tx}" y2="${rulerY}" stroke="#0f172a" stroke-width="0.28" />`
    );
    out.push(
      `<text x="${tx}" y="${rulerY - 2.3}" text-anchor="middle" font-family="DejaVu Sans, Inter, Arial, sans-serif" font-size="1.9" fill="#334155">${mm}</text>`
    );
  }
  out.push(
    `<text x="${rulerX}" y="${
      rulerY + 2.3
    }" font-family="DejaVu Sans, Inter, Arial, sans-serif" font-size="1.95" fill="#475569">Kontrolno ravnilo tiska 0–50 mm (vse mere risbe so v mm)</text>`
  );

  // GLAVA RISBE (spodaj desno po ISO 7200)
  const tbW = isA3 ? 170 : 145;
  const tbH = isA3 ? 36 : 33;
  const tbX = W - mR - tbW;
  const tbY = H - mB - tbH;

  out.push(
    `<rect x="${tbX}" y="${tbY}" width="${tbW}" height="${tbH}" fill="#f8fafc" stroke="#0f172a" stroke-width="0.55" />`
  );

  // Vodoravne razdelilne črte v glavi risbe
  const r1 = tbY + tbH * 0.34;
  const r2 = tbY + tbH * 0.68;
  const c1 = tbX + tbW * 0.56;
  const c2 = tbX + tbW * 0.78;

  out.push(
    `<line x1="${tbX}" y1="${r1.toFixed(2)}" x2="${tbX + tbW}" y2="${r1.toFixed(
      2
    )}" stroke="#0f172a" stroke-width="0.3" />`
  );
  out.push(
    `<line x1="${tbX}" y1="${r2.toFixed(2)}" x2="${tbX + tbW}" y2="${r2.toFixed(
      2
    )}" stroke="#0f172a" stroke-width="0.3" />`
  );
  out.push(
    `<line x1="${c1.toFixed(2)}" y1="${r1.toFixed(2)}" x2="${c1.toFixed(2)}" y2="${
      tbY + tbH
    }" stroke="#0f172a" stroke-width="0.3" />`
  );
  out.push(
    `<line x1="${c2.toFixed(2)}" y1="${tbY}" x2="${c2.toFixed(2)}" y2="${
      tbY + tbH
    }" stroke="#0f172a" stroke-width="0.3" />`
  );

  // Vrstica 1: Ime projekta + Format/Merilo
  out.push(
    `<text x="${tbX + 2.5}" y="${(tbY + 3.2).toFixed(
      2
    )}" font-family="DejaVu Sans, Inter, Arial, sans-serif" font-size="1.95" fill="#475569">NAZIV PROJEKTA / IZDELKA</text>`
  );
  out.push(
    `<text x="${tbX + 2.5}" y="${(tbY + 8.6).toFixed(
      2
    )}" font-family="DejaVu Sans, Inter, Arial, sans-serif" font-size="3.4" font-weight="700" fill="#0f172a">${escapeXml(
      sheet.projectName.slice(0, 44)
    )}</text>`
  );

  out.push(
    `<text x="${(c2 + 2.2).toFixed(2)}" y="${(tbY + 3.2).toFixed(
      2
    )}" font-family="DejaVu Sans, Inter, Arial, sans-serif" font-size="1.95" fill="#475569">MERILO / FORMAT</text>`
  );
  out.push(
    `<text x="${(c2 + 2.2).toFixed(2)}" y="${(tbY + 8.6).toFixed(
      2
    )}" font-family="DejaVu Sans, Inter, Arial, sans-serif" font-size="3.3" font-weight="700" fill="#1d4ed8">${escapeXml(
      sheet.scaleLabel
    )}  •  ${sheet.format}</text>`
  );

  // Vrstica 2: Material | Predloga | Datum
  out.push(
    `<text x="${tbX + 2.5}" y="${(r1 + 3.1).toFixed(
      2
    )}" font-family="DejaVu Sans, Inter, Arial, sans-serif" font-size="1.9" fill="#475569">MATERIAL</text>`
  );
  out.push(
    `<text x="${tbX + 2.5}" y="${(r1 + 7.8).toFixed(
      2
    )}" font-family="DejaVu Sans, Inter, Arial, sans-serif" font-size="2.45" font-weight="600" fill="#0f172a">${escapeXml(
      sheet.material.slice(0, 64)
    )}</text>`
  );

  out.push(
    `<text x="${(c1 + 2.2).toFixed(2)}" y="${(r1 + 3.1).toFixed(
      2
    )}" font-family="DejaVu Sans, Inter, Arial, sans-serif" font-size="1.9" fill="#475569">PREDLOGA / ENOTA</text>`
  );
  out.push(
    `<text x="${(c1 + 2.2).toFixed(2)}" y="${(r1 + 7.8).toFixed(
      2
    )}" font-family="DejaVu Sans, Inter, Arial, sans-serif" font-size="2.45" font-weight="600" fill="#0f172a">${escapeXml(
      sheet.templateName
    )} (mm)</text>`
  );

  out.push(
    `<text x="${(c2 + 2.2).toFixed(2)}" y="${(r1 + 3.1).toFixed(
      2
    )}" font-family="DejaVu Sans, Inter, Arial, sans-serif" font-size="1.9" fill="#475569">DATUM</text>`
  );
  out.push(
    `<text x="${(c2 + 2.2).toFixed(2)}" y="${(r1 + 7.8).toFixed(
      2
    )}" font-family="DejaVu Sans, Inter, Arial, sans-serif" font-size="2.55" font-weight="700" fill="#0f172a">${escapeXml(
      sheet.dateSl
    )}</text>`
  );

  // Vrstica 3: Opomba | Projekcija ISO-E | Podpis Risba Studio • Made by Markec
  out.push(
    `<text x="${tbX + 2.5}" y="${(r2 + 3.1).toFixed(
      2
    )}" font-family="DejaVu Sans, Inter, Arial, sans-serif" font-size="1.9" fill="#475569">OPOMBA ZA DELAVNICO / MONTAŽO</text>`
  );
  out.push(
    `<text x="${tbX + 2.5}" y="${(r2 + 7.8).toFixed(
      2
    )}" font-family="DejaVu Sans, Inter, Arial, sans-serif" font-size="2.3" fill="#334155">${escapeXml(
      (sheet.authorNote || "Preveri mere na objektu pred razrezom.").slice(0, 46)
    )}</text>`
  );

  // ISO-E simbol projekcije v srednji celici
  const symX = c1 + 6;
  const symY = r2 + 5.6;
  out.push(
    `<polygon points="${symX - 3},${symY - 1.5} ${symX + 3},${symY - 2.6} ${symX + 3},${
      symY + 2.6
    } ${symX - 3},${symY + 1.5}" fill="none" stroke="#0f172a" stroke-width="0.28" />`
  );
  out.push(
    `<circle cx="${symX + 8.5}" cy="${symY}" r="2.3" fill="none" stroke="#0f172a" stroke-width="0.28" />`
  );
  out.push(
    `<circle cx="${symX + 8.5}" cy="${symY}" r="1.2" fill="none" stroke="#0f172a" stroke-width="0.22" />`
  );
  out.push(
    `<text x="${symX + 13}" y="${
      symY + 0.8
    }" font-family="DejaVu Sans, Inter, Arial, sans-serif" font-size="2.1" font-weight="600" fill="#334155">ISO-E</text>`
  );

  // Blagovna znamka in podpis Made by Markec
  out.push(
    `<text x="${(c2 + 2.2).toFixed(2)}" y="${(r2 + 4.3).toFixed(
      2
    )}" font-family="DejaVu Sans, Inter, Arial, sans-serif" font-size="2.65" font-weight="700" fill="#0f172a">Risba Studio</text>`
  );
  out.push(
    `<text x="${(c2 + 2.2).toFixed(2)}" y="${(r2 + 8.2).toFixed(
      2
    )}" font-family="DejaVu Sans, Inter, Arial, sans-serif" font-size="2.15" font-weight="600" fill="#1d4ed8">Made by Markec</text>`
  );

  return out.join("\n");
}

export function renderTechnicalSheetSvgString(
  sheet: TechnicalSheetData,
  options?: SheetRenderOptions
): string {
  const opts: Required<SheetRenderOptions> = {
    focusView: options?.focusView ?? "vsi",
    showDimensions: options?.showDimensions ?? true,
    showCenterlines: options?.showCenterlines ?? true,
    showHatching: options?.showHatching ?? true,
  };

  if (opts.focusView !== "vsi") {
    const target = sheet.views.find((v) => v.id === opts.focusView) ?? sheet.views[0];
    const vbX = Math.max(0, target.boxX - 6);
    const vbY = Math.max(0, target.boxY - 8);
    const vbW = Math.max(40, target.boxW + 12);
    const vbH = Math.max(35, target.boxH + 14);
    const viewContent = renderSingleViewSvg(target, opts);
    return [
      `<?xml version="1.0" encoding="UTF-8"?>`,
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vbX.toFixed(2)} ${vbY.toFixed(
        2
      )} ${vbW.toFixed(2)} ${vbH.toFixed(2)}" width="100%" height="100%">`,
      `<rect x="${vbX.toFixed(2)}" y="${vbY.toFixed(2)}" width="${vbW.toFixed(
        2
      )}" height="${vbH.toFixed(2)}" fill="#ffffff" />`,
      viewContent,
      `</svg>`,
    ].join("\n");
  }

  const viewsSvg = sheet.views.map((v) => renderSingleViewSvg(v, opts)).join("\n");
  const borderAndTitleSvg = renderTitleBlockAndBorderSvg(sheet);

  return [
    `<?xml version="1.0" encoding="UTF-8"?>`,
    `<svg xmlns="http://www.w3.org/2000/svg" width="${sheet.sheetWidthMm}mm" height="${sheet.sheetHeightMm}mm" viewBox="0 0 ${sheet.sheetWidthMm} ${sheet.sheetHeightMm}">`,
    borderAndTitleSvg,
    viewsSvg,
    `</svg>`,
  ].join("\n");
}
