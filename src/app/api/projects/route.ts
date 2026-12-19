import crypto from "crypto";
import { db } from "@/db";
import { projects } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { sanitizeDimensions } from "@/lib/cad-engine";
import { ProjectData, ScaleMode, SheetFormat, TemplateId } from "@/lib/types";
import { desc, eq } from "drizzle-orm";

export const dynamic = "force-dynamic";

const VALID_TEMPLATES = new Set<TemplateId>([
  "ograja",
  "terasa",
  "stopnice",
  "miza",
  "omara",
  "okvir",
  "polica",
]);

function rowToProjectData(row: typeof projects.$inferSelect): ProjectData {
  const tpl = VALID_TEMPLATES.has(row.templateId as TemplateId)
    ? (row.templateId as TemplateId)
    : "ograja";

  return {
    id: row.id,
    name: row.name,
    templateId: tpl,
    material: row.material,
    sheetFormat: row.sheetFormat === "A3" ? "A3" : ("A4" as SheetFormat),
    scaleMode: (row.scaleMode || "auto") as ScaleMode,
    authorNote: row.authorNote || "",
    dimensions: sanitizeDimensions(row.dimensions, tpl),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return Response.json(
      { error: "Za dostop do oblačnih projektov se prijavite z e-pošto." },
      { status: 401 }
    );
  }

  const rows = await db
    .select()
    .from(projects)
    .where(eq(projects.userId, user.id))
    .orderBy(desc(projects.updatedAt));

  return Response.json({
    projects: rows.map(rowToProjectData),
    syncedAt: new Date().toISOString(),
  });
}

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return Response.json(
      { error: "Za shranjevanje v oblak se prijavite z e-pošto." },
      { status: 401 }
    );
  }

  try {
    const body = (await req.json()) as {
      project?: Partial<ProjectData>;
      projects?: Array<Partial<ProjectData>>;
    };

    const incomingList: Array<Partial<ProjectData>> = body.projects
      ? body.projects
      : body.project
      ? [body.project]
      : [];

    if (incomingList.length === 0) {
      return Response.json({ error: "Manjkajo podatki projekta." }, { status: 400 });
    }

    for (const raw of incomingList) {
      const tpl: TemplateId =
        raw.templateId && VALID_TEMPLATES.has(raw.templateId)
          ? raw.templateId
          : "ograja";

      const cleanDims = sanitizeDimensions(
        raw.dimensions ?? {
          lengthMm: 2400,
          widthMm: 50,
          heightMm: 1050,
          thicknessMm: 20,
          spacingMm: 110,
          angleDeg: 90,
        },
        tpl
      );

      let projectId =
        typeof raw.id === "string" && raw.id.trim().length > 3
          ? raw.id.trim()
          : crypto.randomUUID();

      const existingRows = await db
        .select()
        .from(projects)
        .where(eq(projects.id, projectId))
        .limit(1);

      const now = new Date();
      const name = (raw.name?.trim() || "Moj projekt").slice(0, 120);
      const material = (raw.material?.trim() || "Jeklo S235JR").slice(0, 140);
      const sheetFormat = raw.sheetFormat === "A3" ? "A3" : "A4";
      const scaleMode = (raw.scaleMode || "auto").slice(0, 16);
      const authorNote = (raw.authorNote || "").slice(0, 200);

      if (existingRows[0]) {
        if (existingRows[0].userId !== user.id) {
          // Če lokalni ID pripada drugemu uporabniku, ustvarimo novega za tega uporabnika
          projectId = `${user.id}-${crypto.randomUUID()}`;
          await db.insert(projects).values({
            id: projectId,
            userId: user.id,
            name,
            templateId: tpl,
            material,
            sheetFormat,
            scaleMode,
            authorNote,
            dimensions: cleanDims,
            updatedAt: now,
          });
        } else {
          await db
            .update(projects)
            .set({
              name,
              templateId: tpl,
              material,
              sheetFormat,
              scaleMode,
              authorNote,
              dimensions: cleanDims,
              updatedAt: now,
            })
            .where(eq(projects.id, projectId));
        }
      } else {
        await db.insert(projects).values({
          id: projectId,
          userId: user.id,
          name,
          templateId: tpl,
          material,
          sheetFormat,
          scaleMode,
          authorNote,
          dimensions: cleanDims,
          updatedAt: now,
        });
      }
    }

    const allRows = await db
      .select()
      .from(projects)
      .where(eq(projects.userId, user.id))
      .orderBy(desc(projects.updatedAt));

    return Response.json({
      ok: true,
      projects: allRows.map(rowToProjectData),
      syncedAt: new Date().toISOString(),
    });
  } catch (err) {
    console.error("Save project error:", err);
    return Response.json(
      { error: "Napaka pri shranjevanju projekta." },
      { status: 500 }
    );
  }
}
