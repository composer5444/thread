#!/usr/bin/env node
// naver-scrape.mjs — Fetch top 5 Naver blog tab results for a Korean keyword.
// Usage: node scripts/naver-scrape.mjs "<keyword>" "<output.json>"
//
// Output JSON schema:
//   [ { rank, title, url, author, preview } ]

import puppeteer from "puppeteer";
import { writeFile, mkdir } from "node:fs/promises";
import { dirname } from "node:path";

const [, , keyword, outputPath] = process.argv;

if (!keyword || !outputPath) {
  console.error('Usage: node naver-scrape.mjs "<keyword>" "<output.json>"');
  process.exit(1);
}

const UA = "HospitalBlogBot/1.0 (+contact@example.com)";
const SEARCH_URL = `https://search.naver.com/search.naver?ssc=tab.blog.all&sm=tab_jum&query=${encodeURIComponent(keyword)}`;

// Naver's search results layout has changed multiple times. We try multiple
// selector strategies and pick whichever produces 5+ valid hits.
const SELECTOR_STRATEGIES = [
  {
    item: "li.bx",
    title: ".title_area a, .total_tit, a.title_link",
    author: ".user_info a, .sub_txt, .name",
    preview: ".dsc_area, .api_txt_lines, .total_dsc",
  },
  {
    item: ".view_wrap",
    title: ".title_link, .title a",
    author: ".sub_txt, .name",
    preview: ".dsc_txt",
  },
  {
    item: "[data-template-id]",
    title: "a[class*='title']",
    author: "[class*='name'], [class*='author']",
    preview: "[class*='dsc'], [class*='desc']",
  },
];

async function main() {
  await mkdir(dirname(outputPath), { recursive: true });

  const browser = await puppeteer.launch({
    headless: true,
    args: ["--no-sandbox", "--disable-setuid-sandbox"],
  });

  try {
    const page = await browser.newPage();
    await page.setUserAgent(UA);
    await page.setViewport({ width: 1280, height: 900 });

    await page.goto(SEARCH_URL, { waitUntil: "networkidle2", timeout: 30000 });

    // Give the page a moment for JS-rendered lists to settle
    await new Promise((r) => setTimeout(r, 1500));

    const results = await page.evaluate((strategies) => {
      for (const strat of strategies) {
        const nodes = Array.from(document.querySelectorAll(strat.item));
        const items = [];
        for (const node of nodes) {
          const titleEl = node.querySelector(strat.title);
          if (!titleEl) continue;
          const href = titleEl.getAttribute("href") || "";
          if (!href || !href.includes("blog.naver.com")) continue;
          items.push({
            title: (titleEl.textContent || "").trim().replace(/\s+/g, " "),
            url: href,
            author: (
              node.querySelector(strat.author)?.textContent || ""
            )
              .trim()
              .replace(/\s+/g, " "),
            preview: (
              node.querySelector(strat.preview)?.textContent || ""
            )
              .trim()
              .replace(/\s+/g, " "),
          });
          if (items.length >= 5) break;
        }
        if (items.length >= 3) return items;
      }
      return [];
    }, SELECTOR_STRATEGIES);

    if (results.length === 0) {
      console.error(
        JSON.stringify({
          status: "no_results",
          message:
            "Could not parse any blog results. Naver HTML may have changed or no results exist for this keyword.",
          keyword,
        })
      );
      process.exit(2);
    }

    const ranked = results.slice(0, 5).map((r, i) => ({ rank: i + 1, ...r }));
    await writeFile(outputPath, JSON.stringify(ranked, null, 2), "utf-8");

    console.log(
      JSON.stringify({
        status: ranked.length === 5 ? "ok" : "partial",
        count: ranked.length,
        output_path: outputPath,
      })
    );
  } finally {
    await browser.close();
  }
}

main().catch((err) => {
  console.error(
    JSON.stringify({ status: "error", message: err.message, stack: err.stack })
  );
  process.exit(1);
});
