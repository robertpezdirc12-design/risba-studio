import { CadComputationResult, DimensionAnnotation2D } from "./types";

function toDxfSafeText(input: string): string {
  // Zagotovimo 100 % berljivost tako v starejših R12 kot novejših CAD/CNC bralnikih
  return input
    .replace(/č/g, "c")
    .replace(/Č/g, "C")
    .replace(/š/g, "s")
    .replace(/Š/g, "S")
    .replace(/ž/g, "z")
    .replace(/Ž/g, "Z")
    .replace(/×/g, "x")
    .replace(/•/g, "-")
    .replace(/–/g, "-")
    .replace(/—/g, "-")
    .replace(/°/g, " deg");
}

function dxfLine(
  layer: string,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  ltype = "CONTINUOUS"
): string {
  return [
    "0",
    "LINE",
    "8",
    layer,
    "6",
    ltype,
    "10",
    x1.toFixed(3),
    "20",
    y1.toFixed(3),
    "30",
    "0.0",
    "11",
    x2.toFixed(3),
    "21",
    y2.toFixed(3),
    "31",
    "0.0",
  ].join("\r\n");
}

function dxfRect(
  layer: string,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  ltype = "CONTINUOUS"
): string {
  return [
    dxfLine(layer, x1, y1, x2, y1, ltype),
    dxfLine(layer, x2, y1, x2, y2, ltype),
    dxfLine(layer, x2, y2, x1, y2, ltype),
    dxfLine(layer, x1, y2, x1, y1, ltype),
  ].join("\r\n");
}

function dxfText(
  layer: string,
  x: number,
  y: number,
  height: number,
  text: string,
  rotationDeg = 0
): string {
  return [
    "0",
    "TEXT",
    "8",
    layer,
    "10",
    x.toFixed(3),
    "20",
    y.toFixed(3),
    "30",
    "0.0",
    "40",
    height.toFixed(3),
    "1",
    toDxfSafeText(text),
    "50",
    rotationDeg.toFixed(1),
  ].join("\r\n");
}

export function generateDxfString(calc: CadComputationResult): string {
  const sheet = calc.sheet;
  const M = sheet.scaleDenominator; // Pretvorba iz mm na listu v 1:1 modelne mm!
  const H = sheet.sheetHeightMm;

  const mx = (xSheetMm: number) => xSheetMm * M;
  const my = (ySheetMm: number) => (H - ySheetMm) * M;

  const entities: string[] = [];

  // Zunanji okvir in glava risbe v sloju GLAVA
  const mL = sheet.marginLeftMm;
  const mT = sheet.marginTopMm;
  const mR = sheet.marginRightMm;
  const mB = sheet.marginBottomMm;

  entities.push(
    dxfRect("GLAVA", mx(mL), my(H - mB), mx(sheet.sheetWidthMm - mR), my(mT))
  );

  const isA3 = sheet.format === "A3";
  const tbW = isA3 ? 170 : 145;
  const tbH = isA3 ? 36 : 33;
  const tbX = sheet.sheetWidthMm - mR - tbW;
  const tbY = H - mB - tbH;

  entities.push(dxfRect("GLAVA", mx(tbX), my(H - mB), mx(tbX + tbW), my(tbY)));
  entities.push(
    dxfText(
      "GLAVA",
      mx(tbX + 3),
      my(tbY + 9),
      3.2 * M,
      `${sheet.projectName} | Merilo lista ${sheet.scaleLabel} (DXF model 1:1 mm)`
    )
  );
  entities.push(
    dxfText(
      "GLAVA",
      mx(tbX + 3),
      my(tbY + 19),
      2.4 * M,
      `Material: ${sheet.material} | Datum: ${sheet.dateSl}`
    )
  );
  entities.push(
    dxfText(
      "GLAVA",
      mx(tbX + 3),
      my(tbY + 29),
      2.4 * M,
      `Risba Studio - Made by Markec | Predloga: ${sheet.templateName}`
    )
  );

  const addDimDxf = (dim: DimensionAnnotation2D) => {
    if (dim.orientation === "horizontal") {
      const xL = Math.min(dim.x1, dim.x2);
      const xR = Math.max(dim.x1, dim.x2);
      const dimY = dim.y1 + dim.offsetMm;
      entities.push(dxfLine("KOTE", mx(xL), my(dim.y1), mx(xL), my(dimY)));
      entities.push(dxfLine("KOTE", mx(xR), my(dim.y1), mx(xR), my(dimY)));
      entities.push(dxfLine("KOTE", mx(xL), my(dimY), mx(xR), my(dimY)));
      entities.push(
        dxfText("KOTE", mx((xL + xR) / 2 - 3), my(dimY - 1.0), 2.5 * M, dim.text)
      );
    } else {
      const yT = Math.min(dim.y1, dim.y2);
      const yB = Math.max(dim.y1, dim.y2);
      const dimX = dim.x1 + dim.offsetMm;
      entities.push(dxfLine("KOTE", mx(dim.x1), my(yT), mx(dimX), my(yT)));
      entities.push(dxfLine("KOTE", mx(dim.x1), my(yB), mx(dimX), my(yB)));
      entities.push(dxfLine("KOTE", mx(dimX), my(yT), mx(dimX), my(yB)));
      entities.push(
        dxfText("KOTE", mx(dimX - 1.0), my((yT + yB) / 2 + 2), 2.5 * M, dim.text, 90)
      );
    }
  };

  for (const view of sheet.views) {
    const labelY = Math.max(14, view.originY - (view.boxH - 24) - 10.5);
    const isNarrowDxf = view.boxW < 50;
    entities.push(
      dxfText(
        "GLAVA",
        mx(view.originX),
        my(labelY),
        (isNarrowDxf ? 2.3 : 2.8) * M,
        isNarrowDxf ? `${view.title}` : `${view.title} (${view.subtitle})`
      )
    );

    for (const r of view.rects) {
      const layer = r.kind === "hidden" ? "SKRITO" : "OBRIS";
      const ltype = r.kind === "hidden" ? "DASHED" : "CONTINUOUS";
      entities.push(dxfRect(layer, mx(r.x), my(r.y + r.h), mx(r.x + r.w), my(r.y), ltype));
    }

    for (const ln of view.lines) {
      const layer =
        ln.kind === "hatch"
          ? "SRAFURA"
          : ln.kind === "center" || ln.kind === "section-plane"
          ? "SREDISCNICE"
          : ln.kind === "hidden"
          ? "SKRITO"
          : "OBRIS";
      const ltype =
        ln.kind === "center" || ln.kind === "section-plane"
          ? "CENTER"
          : ln.kind === "hidden"
          ? "DASHED"
          : "CONTINUOUS";
      entities.push(dxfLine(layer, mx(ln.x1), my(ln.y1), mx(ln.x2), my(ln.y2), ltype));
    }

    for (const dim of view.dimensions) {
      addDimDxf(dim);
    }
  }

  return [
    "0",
    "SECTION",
    "2",
    "HEADER",
    "9",
    "$ACADVER",
    "1",
    "AC1009",
    "9",
    "$INSUNITS",
    "70",
    "4",
    "9",
    "$MEASUREMENT",
    "70",
    "1",
    "0",
    "ENDSEC",
    "0",
    "SECTION",
    "2",
    "TABLES",
    "0",
    "TABLE",
    "2",
    "LTYPE",
    "70",
    "3",
    "0",
    "LTYPE",
    "2",
    "CONTINUOUS",
    "70",
    "0",
    "3",
    "Polna crta",
    "72",
    "65",
    "73",
    "0",
    "40",
    "0.0",
    "0",
    "LTYPE",
    "2",
    "DASHED",
    "70",
    "0",
    "3",
    "Crtkana crta",
    "72",
    "65",
    "73",
    "2",
    "40",
    "15.0",
    "49",
    "10.0",
    "49",
    "-5.0",
    "0",
    "LTYPE",
    "2",
    "CENTER",
    "70",
    "0",
    "3",
    "Srediscnica",
    "72",
    "65",
    "73",
    "4",
    "40",
    "32.0",
    "49",
    "20.0",
    "49",
    "-4.0",
    "49",
    "4.0",
    "49",
    "-4.0",
    "0",
    "ENDTAB",
    "0",
    "TABLE",
    "2",
    "LAYER",
    "70",
    "6",
    "0",
    "LAYER",
    "2",
    "OBRIS",
    "70",
    "0",
    "62",
    "7",
    "6",
    "CONTINUOUS",
    "0",
    "LAYER",
    "2",
    "SKRITO",
    "70",
    "0",
    "62",
    "8",
    "6",
    "DASHED",
    "0",
    "LAYER",
    "2",
    "SREDISCNICE",
    "70",
    "0",
    "62",
    "4",
    "6",
    "CENTER",
    "0",
    "LAYER",
    "2",
    "SRAFURA",
    "70",
    "0",
    "62",
    "9",
    "6",
    "CONTINUOUS",
    "0",
    "LAYER",
    "2",
    "KOTE",
    "70",
    "0",
    "62",
    "5",
    "6",
    "CONTINUOUS",
    "0",
    "LAYER",
    "2",
    "GLAVA",
    "70",
    "0",
    "62",
    "7",
    "6",
    "CONTINUOUS",
    "0",
    "ENDTAB",
    "0",
    "ENDSEC",
    "0",
    "SECTION",
    "2",
    "ENTITIES",
    entities.join("\r\n"),
    "0",
    "ENDSEC",
    "0",
    "EOF",
    "",
  ].join("\r\n");
}
