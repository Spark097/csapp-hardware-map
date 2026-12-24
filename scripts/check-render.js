#!/usr/bin/env node
"use strict";
/*
 * 渲染检查：用无头浏览器真的打开 index.html，逐个图层、逐个流程、逐步检查。
 *   - 错误（退出码 1）：页面报错、流程标签翻步时移动、泳道图标签被截断（出现 …）
 *   - 提醒：图上标签互相重叠
 *   - 每个图层截一张图到 .render-check/（已在 .gitignore 中忽略）
 *
 * 首次使用：npm install --no-save puppeteer
 * 运行：    node scripts/check-render.js
 * 可选环境变量：CHROME_PATH=浏览器可执行文件路径（不想让 puppeteer 下载 Chrome 时）
 */
const path = require("path");
const fs = require("fs");

let puppeteer;
try {
  puppeteer = require("puppeteer");
} catch (e) {
  console.error("[ERROR] 找不到 puppeteer。请先运行：npm install --no-save puppeteer");
  process.exit(1);
}

const root = path.resolve(__dirname, "..");
const outDir = path.join(root, ".render-check");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  fs.mkdirSync(outDir, { recursive: true });
  const browser = await puppeteer.launch({
    executablePath: process.env.CHROME_PATH || undefined,
    args: ["--no-sandbox"]
  });
  const page = await browser.newPage();
  await page.setViewport({ width: 1600, height: 900 });

  const errors = [];
  const warnings = [];
  page.on("pageerror", (e) => errors.push(`页面异常：${e.message}`));
  page.on("console", (m) => { if (m.type() === "error") errors.push(`控制台错误：${m.text()}`); });

  await page.goto("file://" + path.join(root, "index.html").replace(/\\/g, "/"));
  await sleep(300);

  // 统计一个 SVG 组里文字标签的两两重叠
  const countOverlaps = (selector) => page.evaluate((sel) => {
    const boxes = [...document.querySelectorAll(`${sel} text`)]
      .map((t) => ({ text: t.textContent, b: t.getBBox() }))
      .filter((x) => x.b.width > 0);
    const hits = [];
    for (let i = 0; i < boxes.length; i++) {
      for (let j = i + 1; j < boxes.length; j++) {
        const a = boxes[i].b, c = boxes[j].b;
        if (a.x < c.x + c.width && c.x < a.x + a.width && a.y < c.y + c.height && c.y < a.y + a.height) {
          hits.push(`「${boxes[i].text}」×「${boxes[j].text}」`);
        }
      }
    }
    return hits;
  }, selector);

  const layers = await page.evaluate(() => LAYERS.map((l) => ({ id: l.id, flows: (l.flows || []).map((f) => f.name) })));

  for (const layer of layers) {
    await page.evaluate((id) => {
      [...document.querySelectorAll(".layer-item")].find((e) => e.textContent.startsWith(id)).click();
    }, layer.id);
    await sleep(250);
    await page.screenshot({ path: path.join(outDir, `${layer.id}.png`) });
    (await countOverlaps("#layer-overlays")).forEach((h) => warnings.push(`${layer.id} 静态标签重叠：${h}`));

    for (let fi = 0; fi < layer.flows.length; fi++) {
      const fTag = `${layer.id}「${layer.flows[fi]}」`;
      await page.evaluate((i) => {
        [...document.querySelectorAll("#flows-list button")][i].click();
      }, fi);
      await sleep(150);
      const steps = await page.evaluate(() => activeFlow.layer.flows[activeFlow.flowIdx].steps.length);
      const pos = {};
      for (let si = 0; si < steps; si++) {
        const labels = await page.evaluate(() => [...document.querySelectorAll("#layer-flow text")]
          .filter((t) => !t.textContent.startsWith("▶"))
          .map((t) => [t.textContent, `${t.getAttribute("x")},${t.getAttribute("y")}`]));
        labels.forEach(([txt, xy]) => {
          if (pos[txt] && pos[txt] !== xy) errors.push(`${fTag} 第 ${si + 1} 步时标签「${txt}」移动了位置`);
          pos[txt] = xy;
        });
        (await countOverlaps("#layer-flow")).forEach((h) => warnings.push(`${fTag} 第 ${si + 1} 步标签重叠：${h}`));
        // 每一步翻到时，主图上必须看得到这一步（贴在元件旁的标签，或横幅旁的说明），否则看起来像没翻页
        const shown = await page.evaluate(() => {
          const st = activeFlow.layer.flows[activeFlow.flowIdx].steps[activeFlow.stepIdx];
          const want = stepDisplayLabel(st, activeFlow.stepIdx);
          return { want, ok: [...document.querySelectorAll("#layer-flow text")].some((t) => t.textContent === want) };
        });
        if (!shown.ok) errors.push(`${fTag} 第 ${si + 1} 步「${shown.want}」在主图上看不到`);
        // 流程标签压住元件名称（.node-id 平时透明，鼠标悬停才显示，不算）
        const covered = await page.evaluate(() => {
          const nodeTexts = [...document.querySelectorAll("#layer-nodes text:not(.node-id)")].map((t) => ({ text: t.textContent, b: t.getBBox() })).filter((x) => x.b.width > 0);
          const pills = [...document.querySelectorAll("#layer-flow rect")].map((r) => r.getBBox()).filter((b) => b.width > 0 && b.height < 40);
          const hits = [];
          nodeTexts.forEach((n) => pills.forEach((c) => {
            const a = n.b;
            if (a.x < c.x + c.width && c.x < a.x + a.width && a.y < c.y + c.height && c.y < a.y + a.height) hits.push(n.text);
          }));
          return [...new Set(hits)];
        });
        covered.forEach((t) => warnings.push(`${fTag} 第 ${si + 1} 步流程标签压住了元件文字「${t}」`));
        await page.keyboard.press("ArrowRight");
        await sleep(60);
      }
      const truncated = await page.evaluate(() => [...document.querySelectorAll("#flow-lanes-wrap text")]
        .map((t) => t.textContent).filter((t) => t.endsWith("…")));
      truncated.forEach((t) => errors.push(`${fTag} 泳道图标签被截断：「${t}」`));
      await page.evaluate(() => document.getElementById("btn-flow-stop").click());
      await sleep(80);
    }
  }

  await browser.close();

  const uniq = (arr) => [...new Set(arr)];
  const w = uniq(warnings), e = uniq(errors);
  if (w.length) {
    console.warn(`[WARN] ${w.length} 条提醒：`);
    w.forEach((m) => console.warn(`  - ${m}`));
  }
  if (e.length) {
    console.error(`[FAIL] ${e.length} 处错误：`);
    e.forEach((m) => console.error(`  - ${m}`));
    process.exit(1);
  }
  console.log(`[PASS] 渲染检查通过：${layers.length} 个图层，截图在 .render-check/`);
})();
