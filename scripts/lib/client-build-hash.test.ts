import { afterEach, describe, expect, it } from "bun:test";
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import {
  CLIENT_BUILD_HASH_TOKEN,
  clientBuildHashIntegration,
  computeClientBuildHash,
  resolveStampDirs,
  stampClientBuildHash,
} from "./client-build-hash";

const temps: string[] = [];

function makeTempDir() {
  const dir = mkdtempSync(join(tmpdir(), "rtba-build-hash-"));
  temps.push(dir);
  return dir;
}

afterEach(() => {
  while (temps.length > 0) {
    const dir = temps.pop();
    if (dir) rmSync(dir, { recursive: true, force: true });
  }
});

describe("client-build-hash", () => {
  it("hashes built client assets deterministically and ignores non-client files", () => {
    const root = makeTempDir();
    const clientA = join(root, "a");
    const clientB = join(root, "b");
    mkdirSync(join(clientA, "_astro"), { recursive: true });
    mkdirSync(join(clientB, "_astro"), { recursive: true });

    writeFileSync(join(clientA, "_astro", "app.js"), "console.log(1);");
    writeFileSync(join(clientA, "_astro", "app.css"), "body{}");
    writeFileSync(join(clientA, "index.html"), "<html></html>");
    writeFileSync(join(clientA, "sw.js"), "sw-v1");

    writeFileSync(join(clientB, "_astro", "app.js"), "console.log(1);");
    writeFileSync(join(clientB, "_astro", "app.css"), "body{}");
    writeFileSync(join(clientB, "index.html"), "<html></html>");
    writeFileSync(join(clientB, "sw.js"), "sw-v2");
    writeFileSync(join(clientB, "_astro", "pglite.wasm"), "ignored");

    const hashA = computeClientBuildHash(clientA);
    const hashB = computeClientBuildHash(clientB);
    expect(hashA).toHaveLength(16);
    expect(hashA).toBe(hashB);

    writeFileSync(join(clientB, "_astro", "app.js"), "console.log(2);");
    expect(computeClientBuildHash(clientB)).not.toBe(hashA);
  });

  it("stamps the same hash into both client and server bundles", () => {
    const root = makeTempDir();
    const clientDir = join(root, "client");
    const serverDir = join(root, "server");
    mkdirSync(join(clientDir, "_astro"), { recursive: true });
    mkdirSync(serverDir, { recursive: true });

    const clientFile = join(clientDir, "_astro", "pwa.js");
    const serverFile = join(serverDir, "version.mjs");
    writeFileSync(clientFile, `export const id="${CLIENT_BUILD_HASH_TOKEN}";`);
    writeFileSync(serverFile, `export const id="${CLIENT_BUILD_HASH_TOKEN}";`);

    const hash = computeClientBuildHash(clientDir);
    expect(stampClientBuildHash([clientDir, serverDir], hash)).toBe(2);
    expect(readFileSync(clientFile, "utf8")).toBe(`export const id="${hash}";`);
    expect(readFileSync(serverFile, "utf8")).toBe(`export const id="${hash}";`);
  });

  it("stamps .vercel/output static and function bundles and skips node_modules", () => {
    const root = makeTempDir();
    const clientDir = join(root, "dist", "client");
    const serverDir = join(root, "dist", "server");
    const vercelStatic = join(root, ".vercel", "output", "static");
    const vercelFunc = join(
      root,
      ".vercel",
      "output",
      "functions",
      "_render.func",
    );
    const vercelNodeModules = join(vercelFunc, "node_modules", "pkg");

    mkdirSync(join(clientDir, "_astro"), { recursive: true });
    mkdirSync(serverDir, { recursive: true });
    mkdirSync(join(vercelStatic, "_astro"), { recursive: true });
    mkdirSync(vercelNodeModules, { recursive: true });

    const clientFile = join(clientDir, "_astro", "pwa.js");
    const serverFile = join(serverDir, "entry.mjs");
    const staticFile = join(vercelStatic, "_astro", "pwa.js");
    const funcFile = join(vercelFunc, "entry.mjs");
    const vendorFile = join(vercelNodeModules, "index.js");

    writeFileSync(clientFile, `export const id="${CLIENT_BUILD_HASH_TOKEN}";`);
    writeFileSync(serverFile, `export const id="${CLIENT_BUILD_HASH_TOKEN}";`);
    writeFileSync(staticFile, `export const id="${CLIENT_BUILD_HASH_TOKEN}";`);
    writeFileSync(funcFile, `export const id="${CLIENT_BUILD_HASH_TOKEN}";`);
    writeFileSync(vendorFile, `export const id="${CLIENT_BUILD_HASH_TOKEN}";`);

    expect(resolveStampDirs(clientDir, serverDir, root)).toEqual([
      clientDir,
      serverDir,
      vercelStatic,
      join(root, ".vercel", "output", "functions"),
    ]);

    const expectedHash = computeClientBuildHash(clientDir);
    const integration = clientBuildHashIntegration();
    integration.hooks["astro:config:done"]?.({
      config: {
        root: pathToFileURL(root),
        build: {
          client: pathToFileURL(clientDir),
          server: pathToFileURL(serverDir),
        },
      },
    } as never);
    integration.hooks["astro:build:done"]?.({} as never);

    expect(readFileSync(clientFile, "utf8")).toBe(
      `export const id="${expectedHash}";`,
    );
    expect(readFileSync(serverFile, "utf8")).toBe(
      `export const id="${expectedHash}";`,
    );
    expect(readFileSync(staticFile, "utf8")).toBe(
      `export const id="${expectedHash}";`,
    );
    expect(readFileSync(funcFile, "utf8")).toBe(
      `export const id="${expectedHash}";`,
    );
    expect(readFileSync(vendorFile, "utf8")).toBe(
      `export const id="${CLIENT_BUILD_HASH_TOKEN}";`,
    );
  });
});
