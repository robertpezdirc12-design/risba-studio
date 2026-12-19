import { generateDxfString } from "./export-dxf";
import { generateTrueScalePdfBytes } from "./export-pdf";
import { renderTechnicalSheetSvgString } from "./svg-sheet";
import { CadComputationResult } from "./types";

function slugifySl(text: string): string {
  return (
    text
      .toLowerCase()
      .replace(/č/g, "c")
      .replace(/š/g, "s")
      .replace(/ž/g, "z")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 48) || "tehnicna-risba"
  );
}

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

let cachedFontReg: ArrayBuffer | null = null;
let cachedFontBold: ArrayBuffer | null = null;

export async function exportProjectPdf(calc: CadComputationResult): Promise<void> {
  if (!cachedFontReg || !cachedFontBold) {
    const [resReg, resBold] = await Promise.all([
      fetch("/fonts/DejaVuSans.ttf"),
      fetch("/fonts/DejaVuSans-Bold.ttf"),
    ]);
    if (!resReg.ok || !resBold.ok) {
      throw new Error("Pisave za PDF ni bilo mogoče naložiti.");
    }
    cachedFontReg = await resReg.arrayBuffer();
    cachedFontBold = await resBold.arrayBuffer();
  }

  const pdfBytes = await generateTrueScalePdfBytes(calc, cachedFontReg, cachedFontBold);
  const blob = new Blob([pdfBytes as unknown as BlobPart], {
    type: "application/pdf",
  });
  const base = slugifySl(calc.sheet.projectName);
  const scaleSlug = calc.sheet.scaleLabel.replace(":", "-");
  triggerDownload(
    blob,
    `risba-studio-${base}-${calc.sheet.format}-merilo-${scaleSlug}.pdf`
  );
}

export function exportProjectSvg(calc: CadComputationResult): void {
  const svgStr = renderTechnicalSheetSvgString(calc.sheet, {
    focusView: "vsi",
    showDimensions: true,
    showCenterlines: true,
    showHatching: true,
  });
  const blob = new Blob([svgStr], { type: "image/svg+xml;charset=utf-8" });
  const base = slugifySl(calc.sheet.projectName);
  triggerDownload(blob, `risba-studio-${base}-${calc.sheet.format}.svg`);
}

export function exportProjectDxf(calc: CadComputationResult): void {
  const dxfStr = generateDxfString(calc);
  const blob = new Blob([dxfStr], { type: "application/dxf;charset=utf-8" });
  const base = slugifySl(calc.sheet.projectName);
  triggerDownload(blob, `risba-studio-${base}-1-1-mm.dxf`);
}

export async function exportProjectPng(calc: CadComputationResult): Promise<void> {
  const svgStr = renderTechnicalSheetSvgString(calc.sheet, {
    focusView: "vsi",
    showDimensions: true,
    showCenterlines: true,
    showHatching: true,
  });

  const pxPerMm = 10; // Visoka ločljivost (npr. 2970 × 2100 px za A4)
  const canvasW = Math.round(calc.sheet.sheetWidthMm * pxPerMm);
  const canvasH = Math.round(calc.sheet.sheetHeightMm * pxPerMm);

  const svgWithPx = svgStr
    .replace(`width="${calc.sheet.sheetWidthMm}mm"`, `width="${canvasW}"`)
    .replace(`height="${calc.sheet.sheetHeightMm}mm"`, `height="${canvasH}"`);

  const svgBlob = new Blob([svgWithPx], { type: "image/svg+xml;charset=utf-8" });
  const url = URL.createObjectURL(svgBlob);

  await new Promise<void>((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      try {
        const canvas = document.createElement("canvas");
        canvas.width = canvasW;
        canvas.height = canvasH;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          URL.revokeObjectURL(url);
          reject(new Error("Platno za PNG ni na voljo."));
          return;
        }
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, canvasW, canvasH);
        ctx.drawImage(img, 0, 0, canvasW, canvasH);
        URL.revokeObjectURL(url);

        canvas.toBlob((pngBlob) => {
          if (!pngBlob) {
            reject(new Error("Napaka pri ustvarjanju slike PNG."));
            return;
          }
          const base = slugifySl(calc.sheet.projectName);
          triggerDownload(pngBlob, `risba-studio-${base}-${calc.sheet.format}.png`);
          resolve();
        }, "image/png");
      } catch (err) {
        URL.revokeObjectURL(url);
        reject(err);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Pretvorba SVG v PNG ni uspela."));
    };
    img.src = url;
  });
}
