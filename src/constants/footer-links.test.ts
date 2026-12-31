import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";

const footer = readFileSync(
  new URL("../components/SiteFooter.astro", import.meta.url),
  "utf8",
);

test.each(["https://crib.stimmie.dev", "https://freelance.stimmie.dev"])(
  "the footer links to %s",
  (href) => {
    expect(footer).toContain(`href="${href}"`);
  },
);
