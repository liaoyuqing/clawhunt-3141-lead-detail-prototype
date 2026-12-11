// 录制 AC3「标记无效」操作录屏，并产出 3 张过程截图（4 个原因 / 必选拦截 / 标记后状态）。
// 录屏由 Playwright recordVideo 生成 webm，再用 ffmpeg 转 MP4（需 ffmpeg 在 PATH，或设置 FFMPEG 环境变量）。
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { execFileSync } from "node:child_process";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const evidence = path.join(root, "evidence");
const tmp = path.join(root, ".tmp-video");
const htmlUrl = pathToFileURL(path.join(root, "prototype.html")).href;
const ffmpeg = process.env.FFMPEG || "ffmpeg";

fs.mkdirSync(evidence, { recursive: true });
fs.rmSync(tmp, { recursive: true, force: true });
fs.mkdirSync(tmp, { recursive: true });

const { chromium } = await import("playwright");
const browser = await chromium.launch({ args: ["--lang=zh-CN"] });
const ctx = await browser.newContext({
  viewport: { width: 1440, height: 900 },
  locale: "zh-CN",
  timezoneId: "Asia/Shanghai",
  recordVideo: { dir: tmp, size: { width: 1440, height: 900 } }
});
const page = await ctx.newPage();
await page.goto(htmlUrl + "?state=normal");
await page.waitForTimeout(600);
await page.locator("#actionBar").scrollIntoViewIfNeeded();
await page.waitForTimeout(600);

await page.locator("#btnInvalid").click();
await page.waitForTimeout(1300);
await page.screenshot({ path: path.join(evidence, "AC3-a-invalid-reasons.png") });

await page.locator("#invOk").click();
await page.waitForTimeout(1300);
await page.screenshot({ path: path.join(evidence, "AC3-b-required-error.png") });

await page.locator(".reason").nth(1).click();
await page.waitForTimeout(800);
await page.locator("#invOk").click();
await page.waitForTimeout(1600);
await page.screenshot({ path: path.join(evidence, "AC3-c-marked-invalid.png"), fullPage: true });

const video = page.video();
await page.close();
await ctx.close();
await browser.close();

const webm = await video.path();
const mp4 = path.join(evidence, "AC3-invalid-reasons.mp4");
const gif = path.join(evidence, "AC3-invalid-reasons.gif");
const run = (args) => execFileSync(ffmpeg, ["-hide_banner", "-loglevel", "error", "-y", ...args], { stdio: "inherit" });
run(["-i", webm, "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "24", "-movflags", "+faststart", "-an", mp4]);
run(["-i", mp4, "-vf", "fps=8,scale=800:-1:flags=lanczos,split[s0][s1];[s0]palettegen=max_colors=96[p];[s1][p]paletteuse", gif]);
fs.rmSync(tmp, { recursive: true, force: true });
const kb = (f) => Math.round(fs.statSync(f).size / 1024) + " KB";
console.log("RESULT: VIDEO OK mp4=" + kb(mp4) + " gif=" + kb(gif));
console.log("stills: AC3-a-invalid-reasons.png AC3-b-required-error.png AC3-c-marked-invalid.png");
