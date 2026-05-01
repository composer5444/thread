#!/usr/bin/env node
// parse-blog.mjs — Extract a Naver blog post body as markdown.
// Usage: node scripts/parse-blog.mjs "<url>" "<output.md>"
//
// Handles Naver's SmartEditor 3.0 (.se-main-container) and legacy layouts.
// Naver blogs embed the actual post inside #mainFrame iframe.

import puppeteer from "puppeteer";
import { writeFile, mkdir } from "node:fs/promises";
import { dirname } from "node:path";

const [, , url, outputPath] = process.argv;

if (!url || !outputPath) {
  console.error('Usage: node parse-blog.mjs "<url>" "<output.md>"');
  process.exit(1);
}

const UA = "HospitalBlogBot/1.0 (+contact@example.com)";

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

    await page.goto(url, { waitUntil: "networkidle2", timeout: 30000 });

    // Naver blog posts are embedded in an iframe with id="mainFrame"
    let target = page;
    const iframeHandle = await page.$("#mainFrame").catch(() => null);
    if (iframeHandle) {
      const frame = await iframeHandle.contentFrame();
      if (frame) target = frame;
    }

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
        await target.waitForSelector(sel, { timeout: 3000 });
        foundSelector = sel;
        break;
      } catch {}
    }

    if (!foundSelector) {
      console.error(
        JSON.stringify({
          status: "no_content",
          message: "No known post container found. Post may be private or layout changed.",
          url,
        })
      );
      process.exit(2);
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
      console.error(
        JSON.stringify({
          status: "empty",
          message: "Extracted content is too short.",
          url,
          length: markdown?.length || 0,
        })
      );
      process.exit(2);
    }

    await writeFile(outputPath, markdown, "utf-8");

    const wordCount = markdown.replace(/\s+/g, "").length;
    const headingCount = (markdown.match(/^#{1,6} /gm) || []).length;

    console.log(
      JSON.stringify({
        status: "ok",
        path: outputPath,
        wordCount,
        headingCount,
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
