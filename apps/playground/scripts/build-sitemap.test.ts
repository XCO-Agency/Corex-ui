import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  SITE_ORIGIN,
  STATIC_PATHS,
  collectPublicPaths,
  renderSitemap,
  writeSitemap,
} from "./build-sitemap.mjs";

describe("playground sitemap", () => {
  it("covers every public docs, component, and block page", () => {
    const paths = collectPublicPaths();

    expect(paths.slice(0, STATIC_PATHS.length)).toEqual(STATIC_PATHS);
    expect(paths).toContain("/components/button");
    expect(paths).toContain("/components/combobox");
    expect(paths).toContain("/components/layout");
    expect(paths).toContain("/blocks/onboarding");
    expect(paths).toContain("/blocks/metrics-dashboard");
    expect(paths).not.toContain("/app-icons");
    expect(paths.some((entry) => entry.startsWith("/_capture/"))).toBe(false);
    expect(paths.filter((entry) => entry.startsWith("/components/"))).toHaveLength(91);
    expect(paths.filter((entry) => entry.startsWith("/blocks/"))).toHaveLength(15);
    expect(new Set(paths).size).toBe(paths.length);
  });

  it("renders a valid sitemap of absolute production URLs", () => {
    const xml = renderSitemap(["/", "/components/button"]);
    expect(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>')).toBe(true);
    expect(xml).toContain('<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">');
    expect(xml).toContain(`<loc>${SITE_ORIGIN}/</loc>`);
    expect(xml).toContain(`<loc>${SITE_ORIGIN}/components/button</loc>`);
    expect(xml.toLowerCase()).not.toContain("noindex");
  });

  it("writes sitemap.xml for the production origin", () => {
    const outFile = path.join(
      mkdtempSync(path.join(tmpdir(), "corex-sitemap-")),
      "sitemap.xml",
    );
    const { paths } = writeSitemap({ outFile });
    const xml = readFileSync(outFile, "utf8");

    expect(xml).toContain(`<loc>${SITE_ORIGIN}/installation</loc>`);
    expect(xml).toContain(`<loc>${SITE_ORIGIN}/components/button</loc>`);
    expect(xml).toContain(`<loc>${SITE_ORIGIN}/blocks/cards</loc>`);
    expect(xml.match(/<loc>/g)?.length).toBe(paths.length);
  });
});
