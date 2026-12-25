import { createHash } from "node:crypto";
import {
  existsSync,
  readdirSync,
  readFileSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import type { AstroIntegration } from "astro";

export const CLIENT_BUILD_HASH_TOKEN = "__ROOM_TBA_CLIENT_BUILD_HASH__";

const STAMP_EXTENSIONS = new Set([".js", ".mjs", ".cjs", ".html"]);

function walkFiles(dir: string, out: string[] = []): string[] {
  if (!existsSync(dir)) return out;
  for (const name of readdirSync(dir)) {
    if (name === "node_modules") continue;
    const full = join(dir, name);
    const st = statSync(full);
    if (st.isDirectory()) walkFiles(full, out);
    else out.push(full);
  }
  return out;
}

export function computeClientBuildHash(clientDir: string): string {
  const astroDir = join(clientDir, "_astro");
  const files = walkFiles(astroDir).filter(
    (file) => file.endsWith(".js") || file.endsWith(".css"),
  );
  const indexHtml = join(clientDir, "index.html");
  if (existsSync(indexHtml)) files.push(indexHtml);

  files.sort((a, b) =>
    relative(clientDir, a).localeCompare(relative(clientDir, b)),
  );

  const hash = createHash("sha256");
  for (const file of files) {
    hash.update(relative(clientDir, file));
    hash.update("\0");
    hash.update(readFileSync(file));
    hash.update("\0");
  }
  return hash.digest("hex").slice(0, 16);
}

export function stampClientBuildHash(
  dirs: string[],
  buildHash: string,
): number {
  let stamped = 0;
  for (const dir of dirs) {
    for (const file of walkFiles(dir)) {
      const ext = file.slice(file.lastIndexOf("."));
      if (!STAMP_EXTENSIONS.has(ext)) continue;
      const content = readFileSync(file, "utf8");
      if (!content.includes(CLIENT_BUILD_HASH_TOKEN)) continue;
      writeFileSync(
        file,
        content.replaceAll(CLIENT_BUILD_HASH_TOKEN, buildHash),
      );
      stamped += 1;
    }
  }
  return stamped;
}

export function resolveStampDirs(
  clientDir: string,
  serverDir: string,
  rootDir = "",
): string[] {
  const dirs = [clientDir];
  if (serverDir) dirs.push(serverDir);
  if (rootDir) {
    dirs.push(
      join(rootDir, ".vercel", "output", "static"),
      join(rootDir, ".vercel", "output", "functions"),
    );
  }
  return [...new Set(dirs.filter(Boolean))];
}

export function clientBuildHashIntegration(): AstroIntegration {
  let clientDir = "";
  let serverDir = "";
  let rootDir = "";

  return {
    name: "room-tba-client-build-hash",
    hooks: {
      "astro:config:setup": ({ command, updateConfig }) => {
        updateConfig({
          vite: {
            define: {
              __BUILD_ID__: JSON.stringify(
                command === "build" ? CLIENT_BUILD_HASH_TOKEN : "dev",
              ),
            },
          },
        });
      },
      "astro:config:done": ({ config }) => {
        clientDir = fileURLToPath(config.build.client);
        serverDir = fileURLToPath(config.build.server);
        rootDir = fileURLToPath(config.root);
      },
      "astro:build:done": () => {
        if (!clientDir) return;
        const hash = computeClientBuildHash(clientDir);
        stampClientBuildHash(
          resolveStampDirs(clientDir, serverDir, rootDir),
          hash,
        );
      },
    },
  };
}
