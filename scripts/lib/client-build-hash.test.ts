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
import {
  CLIENT_BUILD_HASH_TOKEN,
  computeClientBuildHash,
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
});
