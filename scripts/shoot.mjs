// 逐 AC 截图（视口宽 1440px）+ 3 状态画板 + MANIFEST（宽高 / 字节 / sha256）。
// 运行：node scripts/shoot.mjs（需 npm install 后的 playwright 与浏览器）
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath, pathToFileURL } from "node:url";
import { execFileSync } from "node:child_process";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const evidence = path.join(root, "evidence");
const htmlUrl = pathToFileURL(path.join(root, "prototype.html")).href;
fs.mkdirSync(evidence, { recursive: true });

const { chromium } = await import("playwright");
const browser = await chromium.launch({ args: ["--lang=zh-CN"] });

async function shot(state, file, opts = {}) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 }, locale: "zh-CN", timezoneId: "Asia/Shanghai" });
  const page = await ctx.newPage();
  await page.goto(htmlUrl + "?state=" + state);
  await page.waitForTimeout(500);
  if (page.locator("#metaCountdown").isVisible()) await page.waitForTimeout(50);
  const target = path.join(evidence, file);
  if (opts.clipSelector) {
    await page.evaluate(() => window.scrollTo(0, 0));
    const box = await page.locator(opts.clipSelector).boundingBox();
    const y = Math.max(0, box.y - 10);
    await page.screenshot({ path: target, clip: { x: 0, y, width: 1440, height: Math.min(box.height + 20, 1200) }, fullPage: true });
  } else {
    await page.screenshot({ path: target, fullPage: opts.fullPage !== false });
  }
  await ctx.close();
  console.log("shot " + file + "  <- state=" + state);
}

await shot("normal", "AC1-progress-bar.png");
await shot("normal", "AC1-detail-stages.png", { clipSelector: "#stageBar" });
await shot("empty", "AC2-disabled-advance.png");
await shot("empty", "AC2-detail-actionbar.png", { clipSelector: "#actionBar" });
await shot("empty", "AC4-a-empty-followups.png");
await shot("viewing_none", "AC4-b-viewing-unscheduled.png");
await shot("savefail", "AC4-c-save-failure.png");

// 三状态画板：把 3 张整页帧并排拼成一帧画板（等比 0.5 缩放，保持可读）。
const frames = [
  { img: "AC4-a-empty-followups.png", title: "状态 A · 无跟进记录空态", note: "「推进到已联系」置灰，原因条显示未录入跟进记录" },
  { img: "AC4-b-viewing-unscheduled.png", title: "状态 B · 带看未安排", note: "带看卡片为空态，需先安排带看才能推进到已带看" },
  { img: "AC4-c-save-failure.png", title: "状态 C · 保存失败", note: "保存报错条可见，已填内容保留，列表不新增" }
];
const tmpHtml = path.join(os.tmpdir(), "lead-detail-artboard.html");
const cells = frames.map((f) => {
  const abs = pathToFileURL(path.join(evidence, f.img)).href;
  return `<div class="cell"><div class="hd">${f.title}</div><div class="note">${f.note}</div><img src="${abs}" width="720"></div>`;
}).join("");
fs.writeFileSync(tmpHtml, `<!DOCTYPE html><html lang="zh-CN"><head><meta charset="utf-8"><style>
body{margin:0;background:#e9edf3;font:14px/1.6 -apple-system,"Microsoft YaHei",sans-serif;color:#1d2129}
.board{display:flex;gap:20px;padding:22px;align-items:flex-start;width:max-content}
.cell{background:#fff;border:1px solid #c9d2de;border-radius:10px;overflow:hidden;box-shadow:0 10px 24px rgba(15,23,42,.10);width:722px}
.hd{background:#1d2129;color:#fff;font-weight:600;padding:8px 12px;font-size:14px}
.note{color:#69707c;font-size:12px;padding:6px 12px 8px}
img{display:block;width:720px;height:auto}
</style></head><body><div class="board">${cells}</div></body></html>`, "utf8");
const ctx2 = await browser.newContext({ viewport: { width: 2320, height: 1000 }, locale: "zh-CN" });
const p2 = await ctx2.newPage();
await p2.goto(pathToFileURL(tmpHtml).href);
await p2.waitForTimeout(600);
await p2.screenshot({ path: path.join(evidence, "AC4-states-artboard.png"), fullPage: true });
await ctx2.close();
fs.rmSync(tmpHtml, { force: true });
console.log("shot AC4-states-artboard.png");
await browser.close();

// ---- MANIFEST ----
const sha = (f) => crypto.createHash("sha256").update(fs.readFileSync(f)).digest("hex");
function pngSize(file) {
  const b = fs.readFileSync(file);
  if (b.slice(1, 4).toString() !== "PNG") return null;
  return { width: b.readUInt32BE(16), height: b.readUInt32BE(20) };
}
function probe(file) {
  try {
    const out = execFileSync("ffprobe", ["-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height,duration,nb_frames", "-of", "default=nw=1", file], { encoding: "utf8" });
    const v = {};
    for (const line of out.trim().split(/\r?\n/)) { const [k, val] = line.split("="); v[k] = val; }
    return { width: Number(v.width), height: Number(v.height), duration: Number(v.duration), frames: Number(v.nb_frames) };
  } catch (e) { return null; }
}

const desc = {
  "AC1-progress-bar.png": "AC1 整页：5 阶段进度条齐全，第 2 阶段「已联系」蓝色高亮（当前阶段），已过阶段打勾",
  "AC1-detail-stages.png": "AC1 局部：阶段进度条 1440px 宽裁切，可见 5 个阶段名与当前阶段高亮环",
  "AC2-disabled-advance.png": "AC2 整页：未录跟进时「推进到「已联系」」按钮置灰，按钮下方原因条与右侧校验项同时给出原因",
  "AC2-detail-actionbar.png": "AC2 局部：操作区 1440px 宽裁切，置灰按钮 + 原因条特写",
  "AC3-a-invalid-reasons.png": "AC3 步骤 1：点「标记无效」后弹窗，4 个原因（无需求/预算不符/已选竞品/联系不上）全部可见，均未选中",
  "AC3-b-required-error.png": "AC3 步骤 2：未选原因直接点「确认标记无效」，弹窗内红条提示「请先选择无效原因（必选 1 项）」，操作未生效",
  "AC3-c-marked-invalid.png": "AC3 步骤 3：选中「预算不符」并确认后，状态标签变「已标记无效」，推进按钮置灰",
  "AC3-invalid-reasons.mp4": "AC3 录屏（8.8 秒，1440x900，H.264）：标记无效弹窗 → 未选原因被拦截 → 选择原因后生效的完整交互",
  "AC3-invalid-reasons.gif": "AC3 录屏的 GIF 预览版（800 宽，8fps）",
  "AC4-a-empty-followups.png": "AC4 状态 A 画板帧：跟进记录区空态「还没有跟进记录」+ 录入第一条跟进按钮（与 AC2 为同一页面状态的整页帧）",
  "AC4-b-viewing-unscheduled.png": "AC4 状态 B 画板帧：带看安排卡片空态「带看未安排」，表单隐藏，带看未安排标签",
  "AC4-c-save-failure.png": "AC4 状态 C 画板帧：保存失败红条（REQ-7f3a91c2）+ 已填内容保留",
  "AC4-states-artboard.png": "AC4 三状态并排画板：A 无跟进空态 / B 带看未安排 / C 保存失败，各一帧",
  "ac-states.log": "逐条状态断言的机器可读日志（AC / 状态项 / 期望值 / 实测值 / PASS / 证据文件）",
  "tests.log": "npm test 的真实输出（静态 8 例 + 交互 7 例）",
  "MANIFEST.json": "本清单的 JSON 版本",
  "MANIFEST.md": "本清单（宽高 / 字节 / sha256）"
};

const files = fs.readdirSync(evidence).filter((f) => f !== "MANIFEST.json" && f !== "MANIFEST.md" && f !== "shoot.log").sort();
const entries = files.map((name) => {
  const full = path.join(evidence, name);
  const st = fs.statSync(full);
  const e = { file: "evidence/" + name, bytes: st.size, sha256: sha(full), description: desc[name] || "" };
  if (name.endsWith(".png")) Object.assign(e, pngSize(full) || {});
  if (/\.(mp4|gif)$/.test(name)) { const pr = probe(full); if (pr) Object.assign(e, pr); }
  return e;
});
fs.writeFileSync(path.join(evidence, "MANIFEST.json"), JSON.stringify({ generatedAt: new Date().toISOString(), files: entries }, null, 2) + "\n", "utf8");
const md = ["# 证据清单（evidence/MANIFEST）", "", "| 文件 | 宽×高 | 字节 | sha256（前 16 位） | 内容 |", "| --- | --- | --- | --- | --- |"]
  .concat(entries.map((e) => "| `" + e.file + "` | " + (e.width ? e.width + "×" + e.height : "-") + " | " + e.bytes + " | `" + e.sha256.slice(0, 16) + "` | " + e.description + " |"))
  .concat(["", "全部 PNG 宽度 ≥ 1400px；录像为 Playwright 录制（webm）后用 ffmpeg 转 H.264 MP4，非页面导出。", ""]);
fs.writeFileSync(path.join(evidence, "MANIFEST.md"), md.join("\n"), "utf8");
console.log("RESULT: SHOOT OK files=" + entries.length);
