import { expect, it } from "bun:test";

// Bun supplies `require` to ESM, so only a real Node import reproduces the
// production crash in @vercel/og 1.0.2 and 1.0.3.
it("@vercel/og loads under Node", () => {
  const run = Bun.spawnSync([
    "node",
    "--input-type=module",
    "-e",
    "const { ImageResponse } = await import('@vercel/og'); if (typeof ImageResponse !== 'function') process.exit(1);",
  ]);
  expect(run.stderr.toString()).toBe("");
  expect(run.exitCode).toBe(0);
});
