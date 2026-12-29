import { ImageResponse } from "next/og";

export const alt = "Recoursly: does your bank cover you when your AI agent messes up?";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const LINE = { display: "flex", fontSize: 84, fontWeight: 800, lineHeight: 1.02 };

export default function Image() {
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        padding: 64,
        background: "#12162b",
        color: "white",
        fontFamily: "sans-serif",
      }}
    >
      <div
        style={{
          display: "flex",
          fontSize: 28,
          fontWeight: 800,
          color: "#c9ff4d",
          letterSpacing: 2,
        }}
      >
        RECOURSLY · AGENT COVER SCORECARD
      </div>
      <div style={{ display: "flex", flexDirection: "column", maxWidth: 1000 }}>
        <div style={LINE}>Does your bank cover you when your</div>
        <div style={{ ...LINE, color: "#c9ff4d" }}>AI agent messes up?</div>
        <div style={{ display: "flex", marginTop: 22, fontSize: 30, color: "#9aa1c0" }}>
          Real terms. Exact quotes. Grades for 20 banks, cards and wallets.
        </div>
      </div>
      <div style={{ display: "flex", fontSize: 24, color: "#9aa1c0" }}>
        General information, not legal or financial advice.
      </div>
    </div>,
    size,
  );
}
