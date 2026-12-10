// @ts-check
import { defineConfig, envField } from "astro/config";
import { fileURLToPath } from "node:url";
import svelte from "@astrojs/svelte";
import AstroPWA from "@vite-pwa/astro";
import node from "@astrojs/node";
import cloudflare from "@astrojs/cloudflare";
import {
  MESSENGER_CONTRIBUTE_TARGET,
  MESSENGER_MAINTAIN_TARGET,
} from "./src/constants/community-links.ts";
import { campusCommunity, campusSite } from "./src/campus.config.ts";

import tailwindcss from "@tailwindcss/vite";

/** Local E2E + integration preview — Vercel adapter does not support `astro preview`. */
const e2eNodeAdapter = process.env.ASTRO_E2E_NODE === "1";

// https://astro.build/config
export default defineConfig({
  site: campusSite.url,

  // Astro's HTML compressor drops the newline+indent that prettier inserts
  // after a closing inline tag, welding words together in prose: "activity
  // type(LEC" instead of "activity type (LEC". The saved bytes are not worth
  // corrupting the wiki and FAQ copy.
  compressHTML: false,

  integrations: [
    svelte(),
    AstroPWA({
      // "prompt" instead of "autoUpdate": an auto-updating worker seizes
      // control of already-open pages mid-boot, their old hashed chunks miss
      // the new precache, the fetches 404, and every cached visitor sees the
      // boot error after each deploy. With "prompt" the old worker keeps
      // serving its own consistent bundle until the user applies the update
      // (StatusBar listens for pwa:need-refresh, wired in src/pwa.ts).
      registerType: "prompt",
      workbox: {
        // AppRoot includes map + editor + PGlite; auth/proposals pushed it past 2 MiB.
        // pglite's wasm (10MB) and data (6MB) must fit: they are the boot
        // path, and an install without them refetches from the network,
        // where any newer deploy 404s the old hashes and boot dies (the
        // "Room TBA did not finish loading" card).
        maximumFileSizeToCacheInBytes: 12 * 1024 * 1024,
        // The Vercel adapter otherwise points globDirectory at dist/server,
        // so nothing client-side gets precached and the app can't load
        // offline. Glob the actual client output instead.
        globDirectory: "dist/client",
        // Precache app assets plus the home shell (only the root index.html,
        // not the ~650 entity SEO pages) so the app loads offline. The
        // navigate fallback serves that shell for offline navigations.
        globPatterns: [
          "**/*.{js,css,ico,png,svg,webmanifest,json,jpg,wasm,data}",
          "index.html",
          "privacy/index.html",
          "terms/index.html",
          "faq/index.html",
          "changelog/index.html",
          "sponsors/index.html",
          "donate/index.html",
          "wiki/emergency-hotlines/index.html",
          "wiki/campus-curfew/index.html",
        ],
        // #716: desktop-only.css is never fetched by mobile viewports at
        // runtime — don't undo that by precaching it into every install
        // (including mobile) regardless of device. Cache it on-demand
        // instead, via the runtimeCaching rule below.
        globIgnores: [
          "**/desktop-only*",
          // Photos and share images, not needed to boot.
          "developers/**",
          "contributors/**",
          "event-images/**",
          "pubmat/**",
          "sponsors/sample-*",
          "uplb-bg-og.jpg",
          "socmed.png",
        ],
        // Vercel skew protection appends ?dpl=<deployment> to every chunk
        // request. Without ignoring it, no precached chunk ever matches, and
        // offline boot silently depends on the browser HTTP cache (gone after
        // eviction, so the app could not start offline at all).
        ignoreURLParametersMatching: [/^utm_/, /^fbclid$/, /^dpl$/],
        navigateFallback: "/",
        navigateFallbackDenylist: [
          /^\/amis-planner(\/|\?|$)/,
          /^\/api\//,
          /^\/privacy(\/|\?|$)/,
          /^\/terms(\/|\?|$)/,
          /^\/faq(\/|\?|$)/,
          /^\/changelog(\/|\?|$)/,
          /^\/sponsors(\/|\?|$)/,
          /^\/donate(\/|\?|$)/,
          /^\/transparency(\/|\?|$)/,
          /^\/wiki(\/|\?|$)/,
          // Server-rendered per pair; the offline app shell would replace the
          // directions with an empty map.
          /^\/route(\/|\?|$)/,
          // /planner is its own page; without this the nav fallback serves the
          // map shell and the planner never opens for returning (SW-cached)
          // users. The `\?` matters: workbox matches denylist against
          // pathname+search, so /planner?term=… must be covered too (#planner).
          // Offline it falls back to the map shell via runtimeCaching below.
          /^\/planner(\/|\?|$)/,
          /^\/final-exams(\/|\?|$)/,
          /^\/calendar(\/|\?|$)/,
          /^\/today(\/|\?|$)/,
          // Server redirects — must hit network, not offline app shell (#471).
          /^\/messenger(\/|\?|$)/,
          /^\/maintain(\/|\?|$)/,
          /^\/discord(\/|\?|$)/,
          // Token page: the offline map shell would hide the reset form.
          /^\/reset-password(\/|\?|$)/,
          // Email confirmation links must load their own page, not the map.
          /^\/verify-email(\/|\?|$)/,
          // Per-user server pages (staff dashboard, invites, unsubscribe).
          /^\/admin(\/|\?|$)/,
          /^\/invite(\/|\?|$)/,
          /^\/unsubscribe(\/|\?|$)/,
        ],
        swDest: "dist/client/sw.js",
        // Cache third-party map resources at runtime so the campus map works
        // offline once visited (or after an explicit "download offline maps").
        runtimeCaching: [
          {
            // The full-screen app routes are denylisted from navigateFallback
            // above so online visits get their own page (and its open*
            // prop). Offline, that left the browser's "No internet" page.
            // Try the network, and when it fails serve the precached map
            // shell; Entry reads the path and opens the right screen
            // (app-screen-path.ts). Nothing is cached here: a stale page
            // would point at hashed chunks a newer deploy no longer has.
            urlPattern: ({ request, url }) =>
              request.mode === "navigate" &&
              /^\/(planner|today|final-exams|calendar)\/?$/.test(url.pathname),
            handler: "NetworkOnly",
            options: {
              // The Astro integration precaches index.html as "/".
              precacheFallback: { fallbackURL: "/" },
            },
          },
          {
            // #716: desktop-only.css, excluded from precache above so mobile
            // installs never fetch it — cached the first time a desktop
            // viewport actually requests it, so repeat offline visits still work.
            urlPattern: /\/desktop-only.*\.css$/,
            handler: "CacheFirst",
            options: {
              cacheName: "desktop-only-css",
              expiration: { maxEntries: 2, maxAgeSeconds: 60 * 60 * 24 * 30 },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
          {
            // #866: PGlite ships ~5 MB of wasm + data. Too big to precache
            // (that would download Postgres during service worker install),
            // but content-hashed, so CacheFirst is safe — a new build emits a
            // new filename and never hits this entry. As with the navigate
            // denylist above, the pattern must tolerate a `?` suffix: workbox
            // matches the full URL, so a `$` anchor alone would miss.
            urlPattern: /\/_astro\/(pglite|initdb)\.[^/?]*\.(wasm|data)(\?|$)/,
            handler: "CacheFirst",
            options: {
              cacheName: "pglite-wasm",
              expiration: {
                maxEntries: 8,
                maxAgeSeconds: 60 * 60 * 24 * 365,
                purgeOnQuotaError: true,
              },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
          {
            // MapTiler vector tiles + tiles.json
            urlPattern: /^https:\/\/api\.maptiler\.com\/.*/i,
            handler: "CacheFirst",
            options: {
              cacheName: "map-tiles",
              expiration: {
                maxEntries: 4000,
                maxAgeSeconds: 60 * 60 * 24 * 30,
                purgeOnQuotaError: true,
              },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
          {
            // Sprites, glyphs, and shaded-relief rasters used by the map style
            urlPattern:
              /^https:\/\/(maputnik|orangemug|klokantech)\.github\.io\/.*/i,
            handler: "CacheFirst",
            options: {
              cacheName: "map-assets",
              expiration: {
                maxEntries: 800,
                maxAgeSeconds: 60 * 60 * 24 * 30,
                purgeOnQuotaError: true,
              },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
        ],
      },
      includeAssets: ["favicon.ico", "apple-touch-icon.png"],
      manifest: {
        name: "Room TBA",
        description:
          "An open-source website built to help UPLB students find their rooms across the Los Baños campus",
        theme_color: "#a30e00",
        icons: [
          {
            src: "pwa-192x192.png",
            sizes: "192x192",
            type: "image/png",
          },
          {
            src: "pwa-512x512.png",
            sizes: "512x512",
            type: "image/png",
          },
        ],
        display_override: ["standalone"],
      },
    }),
  ],

  vite: {
    resolve: {
      alias: [
        {
          // workerd cannot compile hb.wasm from bytes; satori gets a
          // pre-compiled module via src/lib/harfbuzzjs-worker.ts instead.
          // The node/E2E build compiles the same wasm from bytes itself.
          find: /^harfbuzzjs$/,
          replacement: fileURLToPath(
            new URL(
              e2eNodeAdapter
                ? "./src/lib/harfbuzzjs-node.ts"
                : "./src/lib/harfbuzzjs-worker.ts",
              import.meta.url,
            ),
          ),
        },
        {
          // `*.wasm?module` only resolves in the Cloudflare build; the
          // node/E2E build uses inline data URIs instead.
          find: "og-wasm-runtime",
          replacement: fileURLToPath(
            new URL(
              e2eNodeAdapter
                ? "./src/lib/og-wasm-node.ts"
                : "./src/lib/og-wasm.ts",
              import.meta.url,
            ),
          ),
        },
        {
          // workerd-only global patches for the harfbuzzjs emscripten glue.
          find: "og-hbjs-shim",
          replacement: fileURLToPath(
            new URL(
              e2eNodeAdapter
                ? "./src/lib/og-hbjs-shim-node.ts"
                : "./src/lib/og-hbjs-shim.ts",
              import.meta.url,
            ),
          ),
        },
      ],
    },
    preview: {
      host: "127.0.0.1",
    },

    server: {
      host: "localhost",
    },

    optimizeDeps: {
      exclude: ["@electric-sql/pglite"],
    },

    plugins: [tailwindcss()],
  },

  redirects: {
    "/contribute": "/?contribute=1",
    // The money report moved to the org site; keep both old paths alive.
    "/wiki/transparency": "https://www.uplb.tools/transparency",
    "/transparency": "https://www.uplb.tools/transparency",
    "/discord": campusCommunity.discordUrl,
    "/messenger": MESSENGER_CONTRIBUTE_TARGET,
    "/messenger/contribute": MESSENGER_CONTRIBUTE_TARGET,
    "/messenger/maintain": MESSENGER_MAINTAIN_TARGET,
    "/maintain": MESSENGER_MAINTAIN_TARGET,
  },

  // adapter: vercel(),
  env: {
    schema: {
      // Supabase Postgres connection string (Session pooler or direct).
      DATABASE_URL: envField.string({
        access: "secret",
        context: "server",
      }),
      // Public Kubo integration directory. Override locally for fixture/API testing.
      KUBO_ROOM_TBA_DIRECTORY_URL: envField.string({
        access: "secret",
        context: "server",
        optional: true,
      }),
      // Google OAuth client ID (public, for client-side config check)
      PUBLIC_GOOGLE_CLIENT_ID: envField.string({
        access: "public",
        context: "client",
        optional: true,
      }),
      PUBLIC_MAPTILER_KEY: envField.string({
        access: "public",
        context: "client",
        optional: true,
      }),
      // Street View imagery beside a building pin. Optional: with no key the
      // feature is off rather than broken. Public by necessity, the browser
      // requests the images, so restrict it by HTTP referrer.
      PUBLIC_GOOGLE_MAPS_API_KEY: envField.string({
        access: "public",
        context: "client",
        optional: true,
      }),
      // staging | production — drives the staging environment banner (#289).
      PUBLIC_APP_ENV: envField.string({
        access: "public",
        context: "client",
        optional: true,
        default: "production",
      }),
      // Break-glass only: NOT a normal login. Works solely while the database
      // has no active admin (blank-username sign-in creates/reactivates
      // `admin`). Use scripts/set-admin-user.ts instead and leave this unset.
      ADMIN_PASSWORD: envField.string({
        access: "secret",
        context: "server",
        optional: true,
      }),
      // PayMongo secret key for one-time donations (/api/donate).
      PAYMONGO_SECRET_KEY: envField.string({
        access: "secret",
        context: "server",
        optional: true,
      }),
      ADMIN_SESSION_SECRET: envField.string({
        access: "secret",
        context: "server",
        optional: true,
      }),
      // Mixed into the PBKDF2 salt for admin/account passwords
      // (src/lib/auth/password-hash.ts). Optional locally; production warns
      // at runtime when unset. Worker secret: `wrangler secret put`.
      PASSWORD_PEPPER: envField.string({
        access: "secret",
        context: "server",
        optional: true,
      }),
      // PBKDF2 iteration override; default 10_000 when unset.
      PASSWORD_KDF_ITERATIONS: envField.string({
        access: "secret",
        context: "server",
        optional: true,
      }),
      // Direct Google OAuth sign-in (/api/auth/google/*), replacing Supabase
      // Auth. Both unset = Google sign-in reports "not configured".
      GOOGLE_CLIENT_ID: envField.string({
        access: "secret",
        context: "server",
        optional: true,
      }),
      GOOGLE_CLIENT_SECRET: envField.string({
        access: "secret",
        context: "server",
        optional: true,
      }),
      // Optional override for the login callback redirect_uri registered in
      // Google Cloud Console; defaults to <site>/api/auth/google/callback.
      GOOGLE_REDIRECT_URI: envField.string({
        access: "secret",
        context: "server",
        optional: true,
      }),
      // Encrypts staff TOTP secrets at rest (32 bytes, base64 or hex). Unset
      // turns two-step verification off rather than storing seeds in clear.
      TOTP_ENCRYPTION_KEY: envField.string({
        access: "secret",
        context: "server",
        optional: true,
      }),
      // Cloudflare R2 (S3-compatible). Required for /api/admin/upload.
      R2_ACCOUNT_ID: envField.string({
        access: "secret",
        context: "server",
        optional: true,
      }),
      R2_ACCESS_KEY_ID: envField.string({
        access: "secret",
        context: "server",
        optional: true,
      }),
      R2_SECRET_ACCESS_KEY: envField.string({
        access: "secret",
        context: "server",
        optional: true,
      }),
      R2_BUCKET_NAME: envField.string({
        access: "secret",
        context: "server",
        optional: true,
      }),
      // Public base URL for uploaded objects (custom domain or r2.dev).
      R2_PUBLIC_URL: envField.string({
        access: "secret",
        context: "server",
        optional: true,
      }),
      NOTIFICATION_GATEWAY_URL: envField.string({
        access: "secret",
        context: "server",
        optional: true,
      }),
      NOTIFICATION_INGRESS_SECRET: envField.string({
        access: "secret",
        context: "server",
        optional: true,
      }),
      // Resend (editor email digests, #272). Digest is skipped when unset.
      RESEND_API_KEY: envField.string({
        access: "secret",
        context: "server",
        optional: true,
      }),
      // From address, e.g. "Room TBA <digest@uplbtools.me>".
      RESEND_FROM_EMAIL: envField.string({
        access: "secret",
        context: "server",
        optional: true,
      }),
      // Rewrites computed walking directions into prose on /route/*. Optional:
      // unset, the route page ships the deterministic description instead, so
      // local dev and forks work without an AI account.
      ANTHROPIC_API_KEY: envField.string({
        access: "secret",
        context: "server",
        optional: true,
      }),
      // Vercel injects CRON_SECRET; /api/cron/* requires it as a Bearer token.
      CRON_SECRET: envField.string({
        access: "secret",
        context: "server",
        optional: true,
      }),
      // Cloudflare Turnstile on sign-in, sign-up and password reset (#443).
      // Required in production: without the secret those requests are
      // rejected. `astro dev` and TURNSTILE_ALLOW_UNCONFIGURED=1 (E2E
      // preview) skip verification instead.
      PUBLIC_TURNSTILE_SITE_KEY: envField.string({
        access: "public",
        context: "client",
        optional: true,
      }),
      TURNSTILE_SECRET_KEY: envField.string({
        access: "secret",
        context: "server",
        optional: true,
      }),
      // Datadog RUM (client) + server observability (#495). RUM tokens are
      // public by design; omit locally to disable.
      DD_RUM_APPLICATION_ID: envField.string({
        access: "public",
        context: "client",
        optional: true,
      }),
      DD_RUM_CLIENT_TOKEN: envField.string({
        access: "public",
        context: "client",
        optional: true,
      }),
      DD_SITE: envField.string({
        access: "public",
        context: "client",
        optional: true,
        default: "us5.datadoghq.com",
      }),
      DD_SERVICE: envField.string({
        access: "public",
        context: "client",
        optional: true,
        default: "room-tba",
      }),
      DD_ENV: envField.string({
        access: "public",
        context: "client",
        optional: true,
      }),
      DD_VERSION: envField.string({
        access: "public",
        context: "client",
        optional: true,
      }),
      DD_API_KEY: envField.string({
        access: "secret",
        context: "server",
        optional: true,
      }),
      DD_OTLP_ENDPOINT: envField.string({
        access: "secret",
        context: "server",
        optional: true,
      }),
    },
  },
  security: {
    allowedDomains: e2eNodeAdapter ? [{ hostname: "127.0.0.1" }] : [],
  },
  adapter: e2eNodeAdapter
    ? node({ mode: "standalone" })
    : cloudflare({ prerenderEnvironment: "node" }),
});
