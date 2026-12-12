import "server-only";

import { ImageResponse } from "next/og";

import { PrismMark } from "@/components/prism-mark";
import { site } from "@/lib/site";

export const prismOgImageAlt = `${site.name} — ${site.tagline}`;
export const prismOgImageSize = {
  width: 1200,
  height: 630,
};
export const prismOgImageContentType = "image/png";

const columns = [
  {
    title: "Todo",
    color: "#A1A1AA",
    cards: [
      ["#F97066", 72],
      ["#3F3F46", 92],
      ["#3F3F46", 64],
    ],
  },
  {
    title: "In Progress",
    color: "#F59E0B",
    cards: [
      ["#3F3F46", 88],
      ["#F97066", 68],
      ["#3F3F46", 96],
    ],
  },
  {
    title: "Done",
    color: "#10B981",
    cards: [
      ["#3F3F46", 76],
      ["#3F3F46", 92],
      ["#10B981", 62],
    ],
  },
] as const;

function OgPrismMark() {
  return (
    <div
      style={{
        display: "flex",
        width: 72,
        height: 72,
        borderRadius: 14,
        backgroundColor: "#121417",
        color: "#F97066",
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <PrismMark size={52} style={{ color: "#F97066" }} />
    </div>
  );
}

function BoardPreview() {
  return (
    <div
      style={{
        display: "flex",
        width: 430,
        height: 470,
        borderRadius: 28,
        border: "1px solid #2A2D33",
        backgroundColor: "#15171A",
        padding: 18,
        gap: 14,
      }}
    >
      {columns.map((column) => (
        <div
          key={column.title}
          style={{
            display: "flex",
            flexDirection: "column",
            flex: 1,
            borderRadius: 18,
            backgroundColor: "#0F1113",
            padding: 14,
            gap: 12,
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 8,
              color: "#D4D4D8",
              fontSize: 15,
              fontWeight: 600,
            }}
          >
            <div
              style={{
                width: 8,
                height: 8,
                borderRadius: 999,
                backgroundColor: column.color,
              }}
            />
            {column.title}
          </div>
          {column.cards.map(([accent, width]) => (
            <div
              key={`${accent}-${width}`}
              style={{
                display: "flex",
                flexDirection: "column",
                gap: 10,
                borderRadius: 14,
                border: "1px solid #26292E",
                backgroundColor: "#1B1D21",
                padding: 12,
              }}
            >
              <div
                style={{
                  width: 38,
                  height: 12,
                  borderRadius: 999,
                  backgroundColor: accent,
                  opacity: accent === "#3F3F46" ? 0.7 : 0.95,
                }}
              />
              <div
                style={{
                  width,
                  height: 9,
                  borderRadius: 999,
                  backgroundColor: "#52525B",
                }}
              />
              <div
                style={{
                  width: width * 0.62,
                  height: 9,
                  borderRadius: 999,
                  backgroundColor: "#3F3F46",
                }}
              />
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}

export function createPrismOgImage() {
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        backgroundColor: "#0A0A0A",
        color: "#FAFAFA",
        fontFamily: "sans-serif",
        padding: 56,
      }}
    >
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          width: 620,
          height: "100%",
          paddingRight: 48,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
          <OgPrismMark />
          <div style={{ fontSize: 34, fontWeight: 700 }}>{site.name}</div>
        </div>

        <div style={{ display: "flex", flexDirection: "column" }}>
          <div
            style={{
              fontSize: 62,
              fontWeight: 700,
              lineHeight: 1.08,
              letterSpacing: -2,
            }}
          >
            {site.tagline}
          </div>
          <div
            style={{
              marginTop: 28,
              color: "#A1A1AA",
              fontSize: 27,
              lineHeight: 1.35,
            }}
          >
            {site.description}
          </div>
        </div>

        <div style={{ display: "flex", gap: 12 }}>
          {["Issues", "Cycles", "Projects"].map((label) => (
            <div
              key={label}
              style={{
                display: "flex",
                borderRadius: 999,
                border: "1px solid #30333A",
                backgroundColor: "#15171A",
                color: "#D4D4D8",
                fontSize: 20,
                padding: "10px 18px",
              }}
            >
              {label}
            </div>
          ))}
        </div>
      </div>

      <div
        style={{
          display: "flex",
          flex: 1,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <BoardPreview />
      </div>
    </div>,
    { ...prismOgImageSize },
  );
}
