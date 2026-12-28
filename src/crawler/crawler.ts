import { Page } from "playwright";
import { CrawledPage } from "../types.js";
import { logger, slugify } from "../utils/misc.js";

/**
 * Discovers internal pages starting from the seed URL by combining sitemap.xml
 * (if present) with links found in the rendered DOM (nav + in-page anchors).
 * Stays within the same origin; ignores mailto/tel/anchors/external hosts.
 */
export async function crawlSite(
  page: Page,
  seedUrl: string,
  maxPages: number,
  maxDepth: number
): Promise<CrawledPage[]> {
  const origin = new URL(seedUrl).origin;
  const visited = new Set<string>();
  const queue: Array<{ url: string; depth: number }> = [{ url: normalize(seedUrl), depth: 0 }];
  const results: CrawledPage[] = [];

  const sitemapUrls = await tryFetchSitemap(page, origin);
  for (const u of sitemapUrls) {
    if (!visited.has(u) && queue.length < maxPages * 3) queue.push({ url: u, depth: 1 });
  }

  while (queue.length > 0 && results.length < maxPages) {
    const next = queue.shift()!;
    if (visited.has(next.url) || next.depth > maxDepth) continue;
    visited.add(next.url);

    try {
      await page.goto(next.url, { waitUntil: "domcontentloaded", timeout: 30000 });
      await page.waitForTimeout(500);
      const title = (await page.title()) || next.url;

      results.push({
        url: next.url,
        path: new URL(next.url).pathname,
        title,
        depth: next.depth,
        slug: slugify(new URL(next.url).pathname || "home"),
      });
      logger.info(`Discovered page [depth ${next.depth}]: ${next.url}`);

      if (next.depth < maxDepth) {
        const links: string[] = await page.evaluate(() =>
          [...document.querySelectorAll("a[href]")].map((a) => (a as HTMLAnchorElement).href)
        );
        for (const link of links) {
          try {
            const norm = normalize(link);
            const u = new URL(norm);
            if (u.origin !== origin) continue;
            if (/\.(pdf|zip|jpg|jpeg|png|svg|gif|mp4|webm|ico|css|js)$/i.test(u.pathname)) continue;
            if (!visited.has(norm) && !queue.some((q) => q.url === norm)) {
              queue.push({ url: norm, depth: next.depth + 1 });
            }
          } catch {
            // ignore malformed links
          }
        }
      }
    } catch (err) {
      logger.warn(`Failed to load ${next.url}: ${(err as Error).message}`);
    }
  }

  return results;
}

function normalize(url: string): string {
  const u = new URL(url);
  u.hash = "";
  if (u.pathname !== "/" && u.pathname.endsWith("/")) u.pathname = u.pathname.slice(0, -1);
  return u.toString();
}

async function tryFetchSitemap(page: Page, origin: string): Promise<string[]> {
  try {
    const res = await page.request.get(`${origin}/sitemap.xml`, { timeout: 8000 });
    if (!res.ok()) return [];
    const xml = await res.text();
    const matches = [...xml.matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => m[1].trim());
    logger.info(`sitemap.xml found: ${matches.length} URLs`);
    return matches.filter((u) => u.startsWith(origin)).map(normalize);
  } catch {
    return [];
  }
}
