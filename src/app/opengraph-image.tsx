import { ImageResponse } from "next/og";

export const runtime = "edge";
export const alt = "childly — Safe, Scheduled YouTube Shorts & Reels for Kids";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "56px 64px",
          background:
            "linear-gradient(135deg, #FFFBEB 0%, #FFFBF2 50%, #ECFDF5 100%)",
          color: "#1C1917",
          fontFamily: "sans-serif",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: "16px",
          }}
        >
          <div
            style={{
              width: "56px",
              height: "56px",
              borderRadius: "16px",
              background: "linear-gradient(135deg, #F59E0B, #EA580C)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              color: "#FFFFFF",
              fontSize: "30px",
              fontWeight: 900,
            }}
          >
            c
          </div>
          <div style={{ display: "flex", flexDirection: "column" }}>
            <span style={{ fontSize: "32px", fontWeight: 900 }}>childly</span>
            <span style={{ fontSize: "18px", color: "#B45309", fontWeight: 700 }}>
              www.childly.in
            </span>
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "18px" }}>
          <div
            style={{
              fontSize: "56px",
              fontWeight: 900,
              lineHeight: 1.12,
              letterSpacing: "-0.02em",
            }}
          >
            Intentional YouTube Shorts &amp; Reels, Scheduled by Parents
          </div>
          <div
            style={{
              fontSize: "26px",
              color: "#57534E",
              lineHeight: 1.35,
            }}
          >
            7-day character curriculum • Marathi, Hindi &amp; English • Zero
            open search or random feeds
          </div>
        </div>

        <div
          style={{
            display: "flex",
            gap: "16px",
            fontSize: "20px",
            fontWeight: 700,
            color: "#92400E",
          }}
        >
          <span
            style={{
              padding: "10px 20px",
              borderRadius: "999px",
              background: "#FEF3C7",
            }}
          >
            Kids Mode (/watch)
          </span>
          <span
            style={{
              padding: "10px 20px",
              borderRadius: "999px",
              background: "#D1FAE5",
              color: "#065F46",
            }}
          >
            PIN-Locked Parent Hub
          </span>
        </div>
      </div>
    ),
    { ...size }
  );
}
