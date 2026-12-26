import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { handleRequest, isAssetLikePath, isSpaHtmlFallback } from "./routing";

const spa = () =>
  new Response("<!doctype html><title>playground</title>", {
    status: 200,
    headers: { "content-type": "text/html; charset=utf-8" },
  });

function assets(files: Record<string, Response>) {
  return {
    async fetch(request: Request) {
      const { pathname } = new URL(request.url);
      return files[pathname] ? files[pathname].clone() : spa();
    },
  };
}

describe("playground crawler routing", () => {
  it("treats a dotted final segment as an asset path", () => {
    expect(isAssetLikePath("/sitemap.xml")).toBe(true);
    expect(isAssetLikePath("/robots.txt")).toBe(true);
    expect(isAssetLikePath("/assets/app.js")).toBe(true);
    expect(isAssetLikePath("/missing.html")).toBe(true);
    expect(isAssetLikePath("/components/button")).toBe(false);
    expect(isAssetLikePath("/")).toBe(false);
    expect(isAssetLikePath("/_capture/button")).toBe(false);
    expect(isAssetLikePath("/sitemap.xml/")).toBe(true);
  });

  it("recognizes the SPA shell served in place of a missing file", () => {
    expect(isSpaHtmlFallback("/sitemap.xml", spa())).toBe(true);
    expect(isSpaHtmlFallback("/app-window-content.html", spa())).toBe(false);
    expect(
      isSpaHtmlFallback(
        "/robots.txt",
        new Response("ok", { headers: { "content-type": "text/plain" } }),
      ),
    ).toBe(false);
  });

  it("returns 404 for a missing asset and the shell for an app route", async () => {
    const env = {
      ASSETS: assets({
        "/robots.txt": new Response(
          "User-agent: *\nAllow: /\n\nSitemap: https://corex-ui.xco.agency/sitemap.xml\n",
          {
            headers: { "content-type": "text/plain; charset=utf-8" },
          },
        ),
        "/sitemap.xml": new Response(
          '<?xml version="1.0" encoding="UTF-8"?><urlset></urlset>',
          {
            headers: { "content-type": "application/xml; charset=utf-8" },
          },
        ),
        "/app-window-content.html": new Response("<!doctype html><p>frame</p>", {
          headers: { "content-type": "text/html; charset=utf-8" },
        }),
      }),
    };

    const missing = await handleRequest(
      new Request("https://corex-ui.xco.agency/missing.xml"),
      env,
    );
    expect(missing.status).toBe(404);
    expect(missing.headers.get("content-type")).toContain("text/plain");
    expect(missing.headers.get("X-Robots-Tag")).toBeNull();
    expect(await missing.text()).not.toContain("<!doctype html>");

    const sitemap = await handleRequest(
      new Request("https://corex-ui.xco.agency/sitemap.xml"),
      env,
    );
    expect(sitemap.status).toBe(200);
    expect(await sitemap.text()).toContain("<urlset");
    expect(sitemap.headers.get("X-Robots-Tag")).toBeNull();

    const robots = await handleRequest(
      new Request("https://corex-ui.xco.agency/robots.txt"),
      env,
    );
    expect(robots.status).toBe(200);
    expect(await robots.text()).toContain(
      "Sitemap: https://corex-ui.xco.agency/sitemap.xml",
    );
    expect(robots.headers.get("X-Robots-Tag")).toBeNull();

    const page = await handleRequest(
      new Request("https://corex-ui.xco.agency/components/button"),
      env,
    );
    expect(page.status).toBe(200);
    expect(await page.text()).toContain("<!doctype html>");
    expect(page.headers.get("X-Robots-Tag")).toBeNull();

    const frame = await handleRequest(
      new Request("https://corex-ui.xco.agency/app-window-content.html"),
      env,
    );
    expect(frame.status).toBe(200);
    expect(await frame.text()).toContain("frame");
    expect(frame.headers.get("X-Robots-Tag")).toBeNull();
  });

  it("publishes an indexable robots.txt and no site-wide noindex header file", () => {
    const robots = readFileSync(path.join(process.cwd(), "public/robots.txt"), "utf8");
    expect(robots).toContain("User-agent: *");
    expect(robots).toContain("Allow: /");
    expect(robots).toContain("Sitemap: https://corex-ui.xco.agency/sitemap.xml");
    expect(robots.toLowerCase()).not.toContain("noindex");
    expect(robots.toLowerCase()).not.toContain("nofollow");

    expect(existsSync(path.join(process.cwd(), "public/_headers"))).toBe(false);

    const html = readFileSync(path.join(process.cwd(), "index.html"), "utf8");
    expect(html.toLowerCase()).not.toContain("noindex");
    expect(html.toLowerCase()).not.toContain('name="robots"');
  });
});
