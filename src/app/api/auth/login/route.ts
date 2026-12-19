import crypto from "crypto";
import { db } from "@/db";
import { loginCodes, users } from "@/db/schema";
import {
  createUserSession,
  hashPassword,
  verifyPassword,
} from "@/lib/auth";
import { and, desc, eq, gt } from "drizzle-orm";

function normalizeEmail(raw: unknown): string {
  return typeof raw === "string" ? raw.trim().toLowerCase() : "";
}

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as {
      action?: "password" | "send-code" | "verify-code";
      email?: string;
      password?: string;
      code?: string;
      displayName?: string;
    };

    const email = normalizeEmail(body.email);
    if (!isValidEmail(email)) {
      return Response.json(
        { error: "Prosimo, vnesite veljaven e-poštni naslov." },
        { status: 400 }
      );
    }

    const ua = req.headers.get("user-agent") || "Spletna naprava";
    const deviceLabel = ua.includes("Mobile") ? "Mobilni telefon" : "Računalnik";
    const action = body.action ?? "password";

    if (action === "send-code") {
      const sixDigit = String(crypto.randomInt(100000, 999999));
      const expiresAt = new Date(Date.now() + 15 * 60 * 1000);

      await db.insert(loginCodes).values({
        email,
        code: sixDigit,
        expiresAt,
      });

      let emailed = false;
      const resendKey = process.env.RESEND_API_KEY;
      const fromAddr = process.env.EMAIL_FROM || "Risba Studio <onboarding@resend.dev>";

      if (resendKey) {
        try {
          const mailRes = await fetch("https://api.resend.com/emails", {
            method: "POST",
            headers: {
              Authorization: `Bearer ${resendKey}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              from: fromAddr,
              to: [email],
              subject: `Prijavna koda za Risba Studio: ${sixDigit}`,
              html: `<p>Vaša 6-mestna koda za prijavo v <strong>Risba Studio</strong> (Made by Markec) je:</p><h2 style="letter-spacing:4px;">${sixDigit}</h2><p>Koda velja 15 minut.</p>`,
            }),
          });
          emailed = mailRes.ok;
        } catch {
          emailed = false;
        }
      }

      return Response.json({
        ok: true,
        emailed,
        // Če zunanji poštni strežnik v peskovniku ni nastavljen, vrnemo kodo za takojšnjo potrditev v vmesniku
        directCode: emailed ? undefined : sixDigit,
        message: emailed
          ? `6-mestna koda je bila poslana na ${email}.`
          : `6-mestna koda za ${email} je pripravljena.`,
      });
    }

    if (action === "verify-code") {
      const code = typeof body.code === "string" ? body.code.trim() : "";
      if (!/^\d{6}$/.test(code)) {
        return Response.json(
          { error: "Vnesite 6-mestno številčno kodo." },
          { status: 400 }
        );
      }

      const now = new Date();
      const matchingCodes = await db
        .select()
        .from(loginCodes)
        .where(
          and(
            eq(loginCodes.email, email),
            eq(loginCodes.code, code),
            eq(loginCodes.used, false),
            gt(loginCodes.expiresAt, now)
          )
        )
        .orderBy(desc(loginCodes.createdAt))
        .limit(1);

      if (!matchingCodes[0]) {
        return Response.json(
          { error: "Koda ni pravilna ali je potekla. Zahtevajte novo kodo." },
          { status: 401 }
        );
      }

      await db
        .update(loginCodes)
        .set({ used: true })
        .where(eq(loginCodes.id, matchingCodes[0].id));

      let existing = await db
        .select()
        .from(users)
        .where(eq(users.email, email))
        .limit(1);

      if (!existing[0]) {
        const defaultName =
          body.displayName?.trim() || email.split("@")[0] || "Monter";
        existing = await db
          .insert(users)
          .values({
            email,
            displayName: defaultName.slice(0, 60),
          })
          .returning();
      }

      await createUserSession(existing[0].id, deviceLabel);
      return Response.json({
        ok: true,
        user: {
          id: existing[0].id,
          email: existing[0].email,
          displayName: existing[0].displayName,
        },
      });
    }

    // Privzeto: prijava / registracija z e-pošto in geslom
    const password = typeof body.password === "string" ? body.password : "";
    if (password.length < 4) {
      return Response.json(
        { error: "Geslo mora vsebovati vsaj 4 znake." },
        { status: 400 }
      );
    }

    const found = await db
      .select()
      .from(users)
      .where(eq(users.email, email))
      .limit(1);

    let userRecord = found[0];

    if (!userRecord) {
      const defaultName =
        body.displayName?.trim() || email.split("@")[0] || "Monter";
      const inserted = await db
        .insert(users)
        .values({
          email,
          displayName: defaultName.slice(0, 60),
          passwordHash: hashPassword(password),
        })
        .returning();
      userRecord = inserted[0];
    } else if (!userRecord.passwordHash) {
      // Uporabnik se je prej prijavil le s kodo -> nastavimo geslo
      const updated = await db
        .update(users)
        .set({ passwordHash: hashPassword(password) })
        .where(eq(users.id, userRecord.id))
        .returning();
      userRecord = updated[0];
    } else {
      const valid = verifyPassword(password, userRecord.passwordHash);
      if (!valid) {
        return Response.json(
          { error: "Napačno geslo za ta e-poštni naslov." },
          { status: 401 }
        );
      }
    }

    await createUserSession(userRecord.id, deviceLabel);

    return Response.json({
      ok: true,
      user: {
        id: userRecord.id,
        email: userRecord.email,
        displayName: userRecord.displayName,
      },
    });
  } catch (err) {
    console.error("Auth error:", err);
    return Response.json(
      { error: "Napaka na strežniku pri prijavi." },
      { status: 500 }
    );
  }
}
