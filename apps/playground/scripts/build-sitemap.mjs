/**
 * Writes `dist/sitemap.xml` for https://corex-ui.xco.agency from the same
 * public docs routes the playground serves: static pages, every component
 * slug, and every block slug. Capture routes, aliases, and asset files stay out.
 */
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const playgroundDir = resolve(here, "..");

export const SITE_ORIGIN = "https://corex-ui.xco.agency";

export const STATIC_PATHS = [
  "/",
  "/installation",
  "/icons",
  "/apps-icons",
  "/utils",
  "/editor",
];

const SLUG_PATTERN = /^\s*slug:\s*"([^"]+)"/gm;

function readSlugs(dir) {
  const slugs = [];
  for (const file of readdirSync(dir).sort()) {
    if (!/\.(ts|tsx)$/.test(file)) continue;
    const source = readFileSync(resolve(dir, file), "utf8");
    for (const match of source.matchAll(SLUG_PATTERN)) {
      slugs.push(match[1]);
    }
  }
  return slugs;
}

function uniqueSorted(values) {
  return [...new Set(values)].sort((a, b) => a.localeCompare(b));
}

export function collectPublicPaths(root = playgroundDir) {
  const components = uniqueSorted(readSlugs(resolve(root, "src/data/categories")));
  const blocks = uniqueSorted(readSlugs(resolve(root, "src/data/blocks")));
  return [
    ...STATIC_PATHS,
    ...components.map((slug) => `/components/${slug}`),
    ...blocks.map((slug) => `/blocks/${slug}`),
  ];
}

function escapeXml(value) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}

export function renderSitemap(paths, origin = SITE_ORIGIN) {
  const urls = paths
    .map((path) => {
      const loc = path === "/" ? `${origin}/` : `${origin}${path}`;
      return `  <url>\n    <loc>${escapeXml(loc)}</loc>\n  </url>`;
    })
    .join("\n");

  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls}
</urlset>
`;
}

export function writeSitemap({
  root = playgroundDir,
  outFile = resolve(root, "dist/sitemap.xml"),
  origin = SITE_ORIGIN,
} = {}) {
  const paths = collectPublicPaths(root);
  mkdirSync(dirname(outFile), { recursive: true });
  writeFileSync(outFile, renderSitemap(paths, origin));
  return { outFile, paths };
}

const invokedDirectly = process.argv[1] === fileURLToPath(import.meta.url);
if (invokedDirectly) {
  const { outFile, paths } = writeSitemap();
  console.log(`[sitemap] wrote ${paths.length} URLs to ${outFile}`);
}
