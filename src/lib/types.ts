export type TemplateId =
  | "ograja"
  | "terasa"
  | "stopnice"
  | "miza"
  | "omara"
  | "okvir"
  | "polica";

export type SheetFormat = "A4" | "A3";

export type ScaleMode =
  | "auto"
  | "1:1"
  | "1:2"
  | "1:5"
  | "1:10"
  | "1:15"
  | "1:20"
  | "1:25"
  | "1:50";

export type ViewFocus = "vsi" | "naris" | "tloris" | "stranski" | "prerez";

export interface DimensionsMm {
  lengthMm: number; // Dolžina (L) v mm
  widthMm: number; // Širina / globina (Š) v mm
  heightMm: number; // Višina (V) v mm
  thicknessMm: number; // Debelina profila ali plošče (d) v mm
  spacingMm: number; // Razmik med elementi (r) v mm
  angleDeg: number; // Kot naklona ali zajere (α) v °
}

export interface ProjectData {
  id: string;
  name: string;
  templateId: TemplateId;
  material: string;
  sheetFormat: SheetFormat;
  scaleMode: ScaleMode;
  authorNote: string;
  dimensions: DimensionsMm;
  updatedAt: string; // ISO string
}

export interface DimensionFieldSpec {
  key: keyof DimensionsMm;
  label: string;
  shortSymbol: string;
  unit: "mm" | "°";
  helper: string;
  min: number;
  max: number;
  step: number;
}

export interface TemplatePreset {
  id: TemplateId;
  name: string;
  subtitle: string;
  defaultProjectName: string;
  defaultMaterial: string;
  defaultDimensions: DimensionsMm;
  fields: DimensionFieldSpec[];
}

export interface Part3D {
  id: string;
  partCode: string;
  name: string;
  profileSpec: string;
  category: "profil" | "plosca" | "polnilo" | "nosilec";
  // Središče elementa v 3D prostoru v mm (X: levo-desno, Y: gor-dol od 0, Z: naprej-nazaj)
  cx: number;
  cy: number;
  cz: number;
  // Lokalne dimenzije elementa v mm
  lx: number;
  ly: number;
  lz: number;
  // Rotacija v stopinjah (okoli osi Z za naklone v ravnini narisa, Y za tloris, X za stranski ris)
  rotXDeg?: number;
  rotYDeg?: number;
  rotZDeg?: number;
  // Podatki za kosovnico in rezalni seznam
  cutLengthMm: number;
  cutWidthMm: number;
  thicknessMm: number;
  cutAngleLeftDeg: number;
  cutAngleRightDeg: number;
  cutType: "ravni" | "zajera" | "vzpora" | "posevni";
  colorTone: "primarni" | "sekundarni" | "polnilo" | "plosca";
}

export interface BomItem {
  oznaka: string;
  naziv: string;
  specifikacija: string;
  kategorija: "profil" | "plosca" | "polnilo" | "nosilec";
  dolzinaMm: number;
  sirinaMm: number;
  debelinaMm: number;
  kolicina: number;
  material: string;
  kotRezaLeviDeg: number;
  kotRezaDesniDeg: number;
  oblikaReza: "ravni" | "zajera" | "vzpora" | "posevni";
}

export interface Line2D {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  kind: "visible" | "hidden" | "center" | "hatch" | "section-plane" | "frame";
}

export interface Rect2D {
  x: number;
  y: number;
  w: number;
  h: number;
  kind: "visible" | "hidden" | "filled-cut";
  hatched?: boolean;
}

export interface DimensionAnnotation2D {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  offsetMm: number; // Odmik kotirne črte na listu v mm
  orientation: "horizontal" | "vertical" | "aligned";
  text: string;
}

export interface AngleAnnotation2D {
  cx: number;
  cy: number;
  radiusMm: number;
  startDeg: number;
  endDeg: number;
  text: string;
}

export interface View2DData {
  id: "naris" | "tloris" | "stranski" | "prerez";
  title: string;
  subtitle: string;
  // Okvir pogleda na listu v mm (zgornji levi kot je (0,0))
  boxX: number;
  boxY: number;
  boxW: number;
  boxH: number;
  // Izhodišče modela na listu v mm (spodnji levi rob modela na papirju)
  originX: number;
  originY: number;
  modelSpanW: number; // Širina modela v tem pogledu v mm (1:1)
  modelSpanH: number; // Višina modela v tem pogledu v mm (1:1)
  rects: Rect2D[];
  lines: Line2D[];
  dimensions: DimensionAnnotation2D[];
  angles: AngleAnnotation2D[];
  // 1:1 modelne črte za izvoz v AutoCAD DXF (v pravih mm)
  dxfOffsetXMm: number;
  dxfOffsetYMm: number;
}

export interface TechnicalSheetData {
  format: SheetFormat;
  sheetWidthMm: number;
  sheetHeightMm: number;
  marginLeftMm: number;
  marginTopMm: number;
  marginRightMm: number;
  marginBottomMm: number;
  scaleDenominator: number; // Npr. 10 pomeni merilo 1:10
  scaleLabel: string; // Npr. "1:10"
  projectName: string;
  templateName: string;
  material: string;
  dateSl: string;
  authorNote: string;
  views: View2DData[];
}

export interface CadComputationResult {
  parts: Part3D[];
  bom: BomItem[];
  summary: {
    skupajDelov: number;
    razlicnihPozicij: number;
    skupnaDolzinaProfilovM: number;
    skupnaPovrsinaPloscM2: number;
    gabaritTekst: string;
  };
  sheet: TechnicalSheetData;
}

export interface AuthUser {
  id: number;
  email: string;
  displayName: string;
}
