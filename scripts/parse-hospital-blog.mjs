#!/usr/bin/env node
// parse-hospital-blog.mjs — Extract all brand reference posts for 휴먼피부과의원 송도
// Usage: node scripts/parse-hospital-blog.mjs <urls.json> <output-dir>

import { readFile, writeFile, mkdir } from "node:fs/promises";
import { join, dirname } from "node:path";
import puppeteer from "puppeteer";

const [, , urlsPath, outputDir] = process.argv;

if (!urlsPath || !outputDir) {
  console.error('Usage: node parse-hospital-blog.mjs <urls.json> <output-dir>');
  process.exit(1);
}

const UA = "HospitalBlogBot/1.0 (+contact@example.com)";

async function parsePost(url, rank) {
  const browser = await puppeteer.launch({
    headless: true,
    args: ["--no-sandbox", "--disable-setuid-sandbox"],
  });

  try {
    const page = await browser.newPage();
    await page.setUserAgent(UA);
    await page.setViewport({ width: 1280, height: 900 });

    try {
      // Older posts need more lenient wait strategy
      if ([1, 3, 5, 7].includes(rank)) {
        await page.goto(url, { waitUntil: "domcontentloaded", timeout: 60000 });
        // Wait additional time for iframe to load
        await page.waitForTimeout(3000);
      } else {
        await page.goto(url, { waitUntil: "networkidle2", timeout: 30000 });
      }
    } catch (err) {
      return { status: "unreachable", message: err.message };
    }

    // Naver blog posts are embedded in an iframe with id="mainFrame"
    let target = page;
    try {
      const iframeHandle = await page.$("#mainFrame");
      if (iframeHandle) {
        const frame = await iframeHandle.contentFrame();
        if (frame) target = frame;
      }
    } catch {}

    // Wait for content container (try several selectors)
    const containers = [
      ".se-main-container",
      "#postViewArea",
      ".post-view",
      ".post_ct",
    ];
    let foundSelector = null;
    for (const sel of containers) {
      try {
        await target.waitForSelector(sel, { timeout: 5000 });
        foundSelector = sel;
        break;
      } catch {}
    }

    if (!foundSelector) {
      return { status: "no_content", message: "No known post container found." };
    }

    const markdown = await target.evaluate((selector) => {
      const container = document.querySelector(selector);
      if (!container) return "";

      const lines = [];

      // Title extraction
      const titleEl =
        document.querySelector(".se-title-text") ||
        document.querySelector(".pcol1 .tit") ||
        document.querySelector(".htitle") ||
        document.querySelector("title");
      const title = (titleEl?.textContent || "").trim();
      if (title) {
        lines.push(`# ${title}`, "");
      }

      // Walk the container and convert known structures
      const walk = (node) => {
        for (const child of Array.from(node.children)) {
          const tag = child.tagName;
          const classes = Array.from(child.classList || []);
          const txt = (child.textContent || "").trim().replace(/\s+/g, " ");

          if (!txt) continue;

          if (/^H[1-6]$/.test(tag)) {
            const level = Math.min(parseInt(tag[1]) + 1, 6);
            lines.push(`${"#".repeat(level)} ${txt}`, "");
            continue;
          }

          // SmartEditor 3.0 paragraph
          if (classes.includes("se-text-paragraph") || tag === "P") {
            lines.push(txt, "");
            continue;
          }

          // SmartEditor module containers — recurse
          if (
            classes.some((c) => c.startsWith("se-module") || c.startsWith("se-component"))
          ) {
            walk(child);
            continue;
          }

          // Default: recurse
          walk(child);
        }
      };
      walk(container);

      return lines
        .join("\n")
        .replace(/\n{3,}/g, "\n\n")
        .trim();
    }, foundSelector);

    if (!markdown || markdown.length < 100) {
      return { status: "empty", message: "Extracted content too short." };
    }

    return { status: "ok", markdown };
  } catch (err) {
    return { status: "error", message: err.message };
  } finally {
    await browser.close();
  }
}

async function main() {
  const manifestData = JSON.parse(await readFile(urlsPath, "utf-8"));
  await mkdir(outputDir, { recursive: true });

  const results = {
    status: "ok",
    parsed: [],
    skipped: [],
  };

  for (const item of manifestData.items) {
    const { rank, writer, url } = item;
    const outputPath = join(outputDir, `${rank}.md`);

    console.log(`[${rank}] Parsing ${writer}...`);

    const result = await parsePost(url, rank);

    if (result.status === "ok") {
      // Format: title, URL, writer, content
      const header = `# 휴먼피부과의원 송도 — ${writer}
URL: ${url}
Writer: ${writer}
---

`;
      const content = header + result.markdown;
      await writeFile(outputPath, content, "utf-8");

      const wordCount = result.markdown.replace(/\s+/g, "").length;
      const headingCount = (result.markdown.match(/^#{1,6} /gm) || []).length;

      results.parsed.push({
        rank,
        writer,
        path: outputPath,
        wordCount,
        headingCount,
      });
      console.log(`✓ [${rank}] ${writer} — ${wordCount} chars, ${headingCount} headings`);
    } else {
      // Write placeholder file for unreachable posts
      const placeholder = `# 휴먼피부과의원 송도 — ${writer}
URL: ${url}
Writer: ${writer}
STATUS: ${result.status}
Message: ${result.message}
---

(이 포스트를 불러올 수 없습니다. 레거시 포스트일 수 있습니다.)
`;
      await writeFile(outputPath, placeholder, "utf-8");

      results.skipped.push({
        rank,
        writer,
        reason: result.status,
        message: result.message,
      });
      console.log(`✗ [${rank}] ${writer} — ${result.status}: ${result.message}`);
    }
  }

  const skippedCount = results.skipped.length;
  const parsedCount = results.parsed.length;

  if (skippedCount > 2) {
    results.status = "degraded";
    results.warning = `Only ${parsedCount} out of ${manifestData.count} posts parsed successfully. Downstream analysis may be unreliable.`;
  }

  console.log("\n" + JSON.stringify(results, null, 2));
}

main().catch((err) => {
  console.error("Fatal error:", err.message);
  process.exit(1);
});
