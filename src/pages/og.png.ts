import type { APIRoute } from "astro";
import { ImageResponse } from "@vercel/og";

export const prerender = false;

// Hyperscript so we can build Satori elements without JSX in a .ts endpoint.
// A single child is passed bare, not array-wrapped: satori counts a
// one-string array as "more than one child node" and then demands
// display:flex, which silently disables lineClamp ellipsis (#651).
type El = { type: string; props: Record<string, unknown> };
function h(
  type: string,
  props: Record<string, unknown>,
  ...children: unknown[]
): El {
  const flat = children.flat();
  return {
    type,
    props: { ...props, children: flat.length === 1 ? flat[0] : flat },
  };
}

const WIDTH = 1200;
const HEIGHT = 630;
const WHITE = "#ffffff";
const DEFAULT_HOME_TITLE = "UPLB campus map and room finder";
const DEFAULT_HOME_SUBTITLE = "Find UPLB rooms and plan your classes";

let fontPromise: Promise<ArrayBuffer> | null = null;
// A static Inter weight (no fvar table) — satori/@vercel/og crash on variable
// fonts. Lives in /public and is fetched once per warm instance.
function loadFont(origin: string): Promise<ArrayBuffer> {
  fontPromise ??= fetch(new URL("/og-font.woff", origin)).then((r) => {
    if (!r.ok) throw new Error(`font ${r.status}`);
    return r.arrayBuffer();
  });
  return fontPromise;
}

function clamp(value: string | null, max: number): string {
  const v = (value ?? "").trim();
  return v.length > max ? `${v.slice(0, max - 1)}…` : v;
}

export const GET: APIRoute = async ({ url }) => {
  // Exact-URL content is passed by the page: t=title, s=subtitle, k=kicker.
  // No title param means the homepage, which gets a clean default headline and
  // subtitle instead of an empty bottom card.
  const rawTitle = clamp(url.searchParams.get("t"), 90);
  const rawSubtitle = clamp(url.searchParams.get("s"), 96);
  const title = rawTitle || DEFAULT_HOME_TITLE;
  const subtitle = rawTitle
    ? rawSubtitle
    : rawSubtitle || DEFAULT_HOME_SUBTITLE;
  const kicker = clamp(url.searchParams.get("k"), 40);

  let font: ArrayBuffer;
  try {
    font = await loadFont(url.origin);
  } catch {
    return new Response("font unavailable", { status: 500 });
  }

  const card = h(
    "div",
    {
      style: {
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        position: "relative",
        overflow: "hidden",
        fontFamily: "Inter",
      },
    },
    h("img", {
      src: new URL("/uplb-bg-og.jpg", url.origin).toString(),
      width: WIDTH,
      height: HEIGHT,
      style: {
        position: "absolute",
        inset: 0,
        objectFit: "cover",
      },
    }),
    // Flat tint, not a bottom-weighted gradient scrim: Satori does not
    // reliably honour backgroundImage gradients, so the card rendered
    // unchanged. The title carries its own surface instead (below), leaving
    // this tint responsible only for the wordmark and badge.
    h("div", {
      style: {
        position: "absolute",
        inset: 0,
        display: "flex",
        backgroundColor: "rgba(28, 8, 7, 0.42)",
      },
    }),
    h(
      "div",
      {
        style: {
          position: "relative",
          zIndex: 1,
          display: "flex",
          flexDirection: "column",
          width: "100%",
          height: "100%",
          padding: "56px 72px",
        },
      },
      // top row: wordmark + type
      h(
        "div",
        {
          style: {
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          },
        },
        h(
          "div",
          {
            style: {
              display: "flex",
              alignItems: "center",
              gap: 14,
            },
          },
          h(
            "div",
            {
              style: {
                display: "flex",
                alignItems: "center",
                gap: 18,
                padding: "10px 14px",
                backgroundColor: "rgba(28, 8, 7, 0.62)",
                borderRadius: 18,
                fontSize: 32,
                fontWeight: 700,
                letterSpacing: "-0.02em",
                color: WHITE,
              },
            },
            h("img", {
              src: new URL("/logo.png", url.origin).toString(),
              width: 50,
              height: 50,
            }),
            "Room TBA",
          ),
          h(
            "div",
            {
              style: {
                display: "flex",
                alignItems: "center",
                padding: "10px 18px",
                backgroundColor: "rgba(28, 8, 7, 0.54)",
                borderRadius: 999,
                fontSize: 22,
                fontWeight: 600,
                letterSpacing: "-0.01em",
                color: "rgba(255, 255, 255, 0.88)",
              },
            },
            "by uplb.tools",
          ),
        ),
        kicker
          ? h(
              "div",
              {
                style: {
                  display: "flex",
                  fontSize: 20,
                  fontWeight: 600,
                  color: WHITE,
                  background: "rgba(163, 14, 0, 0.9)",
                  borderRadius: 999,
                  padding: "9px 18px",
                  textTransform: "uppercase",
                  letterSpacing: "0.06em",
                },
              },
              kicker,
            )
          : h("div", { style: { display: "flex" } }),
      ),
      // main: entity-specific title + context
      h(
        "div",
        {
          style: {
            display: "flex",
            flexDirection: "column",
            marginTop: "auto",
            maxWidth: 1040,
            // The photo has near-white lettering exactly where the title sits,
            // so a tint over the whole image cannot guarantee contrast. Give
            // the text its own surface instead: white on this is ~13:1 no
            // matter what the background photo does.
            backgroundColor: "rgba(24, 7, 6, 0.82)",
            borderRadius: 22,
            padding: "26px 30px",
          },
        },
        title
          ? h(
              "div",
              {
                style: {
                  // block + lineClamp keeps entity names inside the card.
                  display: "block",
                  lineClamp: 2,
                  fontSize:
                    title.length > 42 ? 60 : title.length > 30 ? 72 : 86,
                  fontWeight: 700,
                  lineHeight: 1.04,
                  letterSpacing: "-0.03em",
                  color: WHITE,
                  textShadow:
                    "0 2px 6px rgba(0, 0, 0, 0.95), 0 0 28px rgba(0, 0, 0, 0.8)",
                },
              },
              title,
            )
          : h("div", { style: { display: "flex" } }),
        subtitle
          ? h(
              "div",
              {
                style: {
                  display: "block",
                  lineClamp: 2,
                  marginTop: 18,
                  fontSize: 30,
                  fontWeight: 500,
                  lineHeight: 1.25,
                  color: "rgba(255, 255, 255, 0.9)",
                  textShadow: "0 2px 8px rgba(0, 0, 0, 0.6)",
                },
              },
              subtitle,
            )
          : h("div", { style: { display: "flex" } }),
      ),
    ),
  );

  return new ImageResponse(card as unknown as never, {
    width: WIDTH,
    height: HEIGHT,
    fonts: [{ name: "Inter", data: font, weight: 700, style: "normal" }],
    headers: {
      "cache-control": "public, max-age=86400, s-maxage=604800, immutable",
    },
  });
};
