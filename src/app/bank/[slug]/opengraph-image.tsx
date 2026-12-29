import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { getScorecardEntry } from "@/lib/data/scorecard";
import { isSupabaseConfigured } from "@/lib/env";
import { countryName, TYPE_LABELS } from "@/lib/labels";
import type { InstitutionType } from "@/lib/types";

export const alt = "Recoursly grade card";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const INK = "#12162b";
const LIME = "#c9ff4d";
const MUTED = "#9aa1c0";

const GRADE_COLORS: Record<string, string> = {
  A: "#22c55e",
  B: "#84cc16",
  C: "#f59e0b",
  D: "#f97316",
  F: "#ef4444",
};

async function logoDataUri(url: string | null): Promise<string | null> {
  if (!url || !url.startsWith("/")) return null;
  try {
    const file = await readFile(join(process.cwd(), "public", url));
    return `data:image/png;base64,${file.toString("base64")}`;
  } catch {
    return null;
  }
}

function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0]?.toUpperCase() ?? "")
    .join("");
}

const ROW = { display: "flex", alignItems: "center", gap: 20 } as const;
const COLUMN = { display: "flex", flexDirection: "column" } as const;

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const entry =
    isSupabaseConfigured() && slug !== "__placeholder__" ? await getScorecardEntry(slug) : null;

  if (!entry) {
    return new ImageResponse(
      <div
        style={{
          ...COLUMN,
          width: "100%",
          height: "100%",
          justifyContent: "center",
          padding: 72,
          background: INK,
          color: "white",
          fontSize: 64,
          fontWeight: 800,
        }}
      >
        <div style={{ display: "flex", color: LIME, fontSize: 30, letterSpacing: 2 }}>
          RECOURSLY
        </div>
        <div style={{ display: "flex", marginTop: 16 }}>
          Does your bank cover you when your AI agent messes up?
        </div>
      </div>,
      size,
    );
  }

  const { institution, score } = entry;
  const logo = await logoDataUri(institution.logo_url);
  const gradeColor = score ? (GRADE_COLORS[score.grade] ?? LIME) : "#6b7280";
  const line = score
    ? `${institution.name}: Grade ${score.grade}`
    : `${institution.name}: Not yet verified`;
  const sub = score
    ? "Here's what happens when your AI agent buys the wrong thing."
    : "We haven't checked their terms yet. We never guess a bank's policy.";
  const meta = `${TYPE_LABELS[institution.type as InstitutionType] ?? institution.type} · ${countryName(institution.country)}`;
  const footer = score
    ? `${score.score}/100 · verified against its own terms`
    : "Agent Cover scorecard";

  return new ImageResponse(
    <div
      style={{
        ...COLUMN,
        width: "100%",
        height: "100%",
        justifyContent: "space-between",
        padding: 64,
        background: INK,
        color: "white",
        fontFamily: "sans-serif",
      }}
    >
      <div style={ROW}>
        {logo ? (
          <img
            src={logo}
            alt=""
            width={72}
            height={72}
            style={{ borderRadius: 16, background: "white" }}
          />
        ) : (
          <div
            style={{
              display: "flex",
              width: 72,
              height: 72,
              borderRadius: 16,
              background: LIME,
              color: INK,
              alignItems: "center",
              justifyContent: "center",
              fontSize: 30,
              fontWeight: 800,
            }}
          >
            {initials(institution.name)}
          </div>
        )}
        <div style={COLUMN}>
          <div style={{ display: "flex", fontSize: 26, fontWeight: 700 }}>{institution.name}</div>
          <div style={{ display: "flex", fontSize: 20, color: MUTED }}>{meta}</div>
        </div>
      </div>

      <div style={{ ...ROW, gap: 36 }}>
        <div
          style={{
            display: "flex",
            width: 168,
            height: 168,
            borderRadius: 36,
            background: gradeColor,
            color: INK,
            alignItems: "center",
            justifyContent: "center",
            fontSize: 104,
            fontWeight: 800,
          }}
        >
          {score ? score.grade : "?"}
        </div>
        <div style={{ ...COLUMN, maxWidth: 820 }}>
          <div style={{ display: "flex", fontSize: 64, fontWeight: 800, lineHeight: 1.05 }}>
            {line}
          </div>
          <div style={{ display: "flex", marginTop: 14, fontSize: 30, color: MUTED }}>{sub}</div>
        </div>
      </div>

      <div style={{ ...ROW, justifyContent: "space-between" }}>
        <div
          style={{ display: "flex", fontSize: 28, fontWeight: 800, color: LIME, letterSpacing: 2 }}
        >
          RECOURSLY
        </div>
        <div style={{ display: "flex", fontSize: 24, color: MUTED }}>{footer}</div>
      </div>
    </div>,
    size,
  );
}
