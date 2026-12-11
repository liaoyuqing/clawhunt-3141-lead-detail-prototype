// 交互自检：用 Playwright 驱动真实 Chromium，逐条验证 AC1–AC4 与两条阶段推进规则。
// 运行：npm install && npx playwright install chromium && npm test
// 依赖仅 playwright（devDependency），不引入任何运行时依赖。
import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const htmlUrl = pathToFileURL(path.join(root, "prototype.html")).href;
const logPath = path.join(root, "evidence", "ac-states.log");
const log = [];
let browser;

const deep = (state) => htmlUrl + "?state=" + state;
const rec = (ac, item, expect, actual, evidence, pass) => {
  const ok = pass === undefined ? String(expect) === String(actual) : !!pass;
  log.push(["AC=" + ac, "ITEM=" + item, "EXPECT=" + expect, "ACTUAL=" + actual, "PASS=" + (ok ? 1 : 0), "EVIDENCE=" + evidence].join(" "));
};

before(async () => {
  const { chromium } = await import("playwright");
  browser = await chromium.launch({ args: ["--lang=zh-CN"] });
});

after(async () => {
  if (browser) await browser.close();
  fs.mkdirSync(path.dirname(logPath), { recursive: true });
  fs.writeFileSync(logPath, log.join("\n") + "\n", "utf8");
});

async function open(state) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 }, locale: "zh-CN", timezoneId: "Asia/Shanghai" });
  const page = await ctx.newPage();
  const external = [];
  const errors = [];
  page.on("request", (r) => { if (!r.url().startsWith("file://")) external.push(r.url()); });
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  page.on("pageerror", (e) => errors.push("pageerror: " + e.message));
  await page.goto(deep(state));
  await page.waitForTimeout(250);
  return { ctx, page, external, errors };
}

test("AC1 五阶段进度条齐全且当前阶段高亮", async () => {
  const { ctx, page, external, errors } = await open("normal");
  const names = await page.locator("#stageBar .stage .stage-name").allInnerTexts();
  assert.equal(names.length, 5);
  assert.deepEqual(names.map((s) => s.replace(/^\d+ · /, "")), ["新线索", "已联系", "已带看", "报价中", "已签约"]);
  const current = page.locator("#stageBar .stage[aria-current=\"step\"]");
  assert.equal(await current.count(), 1);
  assert.equal((await current.locator(".stage-name").innerText()).includes("已联系"), true);
  const bg = await current.locator(".dot").evaluate((el) => getComputedStyle(el).backgroundColor);
  assert.equal(bg, "rgb(0, 82, 217)");
  assert.deepEqual(errors, []);
  assert.deepEqual(external, []);
  rec("AC1", "阶段数量", 5, names.length, "evidence/AC1-progress-bar.png");
  rec("AC1", "当前阶段", "已联系", (await current.locator(".stage-name").innerText()).replace(/^\d+ · /, ""), "evidence/AC1-progress-bar.png");
  rec("AC1", "当前阶段高亮色", "rgb(0, 82, 217)", bg, "evidence/AC1-progress-bar.png");
  await ctx.close();
});

test("AC2 未录跟进时「推进到已联系」置灰并显示原因", async () => {
  const { ctx, page } = await open("empty");
  const btn = page.locator("#btnAdvance");
  assert.equal(await btn.isDisabled(), true);
  assert.equal(await btn.innerText(), "推进到「已联系」");
  const reason = await page.locator("#advanceHintText").innerText();
  assert.match(reason, /未录入跟进记录/);
  assert.equal(await page.locator("#advanceHint").isVisible(), true);
  const mark = await page.locator("#gateList li").first().locator(".mark").innerText();
  assert.equal(mark, "✕");
  rec("AC2", "推进按钮文案", "推进到「已联系」", await btn.innerText(), "evidence/AC2-disabled-advance.png");
  rec("AC2", "推进按钮置灰", true, await btn.isDisabled(), "evidence/AC2-disabled-advance.png");
  rec("AC2", "置灰原因", "未录入跟进记录：至少录入 1 条跟进记录后，才能推进到「已联系」", reason, "evidence/AC2-disabled-advance.png");
  // 反证：录入 1 条跟进后按钮应恢复可点，并能真正推进
  await page.fill("#fuContent", "补录：客户确认 12 月 12 日下午到访，需求为 120㎡ 精装办公。");
  await page.click("#fuSubmit");
  await page.waitForTimeout(700);
  assert.equal(await btn.isDisabled(), false);
  const enabledAfterSave = !(await btn.isDisabled());
  await btn.click();
  await page.waitForTimeout(200);
  assert.equal(await page.evaluate(() => window.__prototype.stageName), "已联系");
  rec("AC2", "补录后按钮可点", "true", String(enabledAfterSave), "evidence/tests.log", enabledAfterSave === true);
  rec("AC2", "补录后阶段", "已联系", await page.evaluate(() => window.__prototype.stageName), "evidence/tests.log");
  await ctx.close();
});

test("规则 未完成带看不能推进到「报价中」", async () => {
  const { ctx, page } = await open("viewing_none");
  const btn = page.locator("#btnAdvance");
  assert.equal(await btn.innerText(), "推进到「已带看」");
  assert.equal(await btn.isDisabled(), true);
  assert.match(await page.locator("#advanceHintText").innerText(), /带看未安排/);
  await page.click("#viewingCta");
  await page.selectOption("#vwProperty", "A3-1802");
  await page.click("#vwSubmit");
  await page.waitForTimeout(200);
  assert.equal(await btn.isDisabled(), false);
  await btn.click();
  await page.waitForTimeout(200);
  assert.equal(await page.evaluate(() => window.__prototype.stageName), "已带看");
  assert.equal(await btn.innerText(), "推进到「报价中」");
  assert.equal(await btn.isDisabled(), true);
  const why = await page.locator("#advanceHintText").innerText();
  const blockedBefore = await btn.isDisabled();
  assert.match(why, /带看未完成/);
  await page.locator("input[name=\"vwResult\"][value=\"满意\"]").check();
  await page.click("#vwSubmit");
  await page.waitForTimeout(200);
  assert.equal(await btn.isDisabled(), false);
  rec("R1", "未完成带看时推进报价中", "置灰", blockedBefore ? "置灰" : "可点", "evidence/AC4-b-viewing-unscheduled.png", blockedBefore === true);
  rec("R1", "置灰原因", "带看未完成：录入带看结果（满意 / 一般 / 不满意）后，才能推进到「报价中」", why, "evidence/AC4-b-viewing-unscheduled.png");
  await ctx.close();
});

test("AC3 标记无效：4 个原因可见且必须选择", async () => {
  const { ctx, page } = await open("normal");
  await page.locator("#btnInvalid").click();
  await page.waitForTimeout(200);
  const reasons = page.locator(".reason .r-t");
  assert.equal(await reasons.count(), 4);
  assert.deepEqual(await reasons.allInnerTexts(), ["无需求", "预算不符", "已选竞品", "联系不上"]);
  await page.locator("#invOk").click();
  await page.waitForTimeout(200);
  assert.equal(await page.locator("#invErr").isVisible(), true);
  assert.equal(await page.locator("#invModal").isVisible(), true);
  assert.equal(await page.evaluate(() => window.__prototype.invalid), false);
  rec("AC3", "无效原因数量", 4, await reasons.count(), "evidence/AC3-a-invalid-reasons.png");
  rec("AC3", "未选择时拦截", true, await page.locator("#invErr").isVisible(), "evidence/AC3-b-required-error.png");
  rec("AC3", "未选择时未生效", false, await page.evaluate(() => window.__prototype.invalid), "evidence/AC3-b-required-error.png");
  await page.locator(".reason").nth(1).click();
  await page.waitForTimeout(150);
  await page.locator("#invOk").click();
  await page.waitForTimeout(250);
  assert.equal(await page.evaluate(() => window.__prototype.invalid), true);
  assert.match(await page.locator("#statusTag").innerText(), /已标记无效/);
  assert.equal(await page.locator("#btnAdvance").isDisabled(), true);
  rec("AC3", "选择后生效", "线索状态 · 已标记无效", await page.locator("#statusTag").innerText(), "evidence/AC3-c-marked-invalid.png");
  await ctx.close();
});

test("规则 转为会员仅在已签约后可点", async () => {
  const { ctx, page } = await open("normal");
  const member = page.locator("#btnMember");
  const advance = page.locator("#btnAdvance");
  assert.equal(await member.isDisabled(), true);
  await advance.click();
  await page.waitForTimeout(150);
  await page.locator("input[name=\"vwResult\"][value=\"满意\"]").check();
  await page.click("#vwSubmit");
  await page.waitForTimeout(150);
  await advance.click();
  await page.waitForTimeout(150);
  assert.equal(await member.isDisabled(), true);
  await advance.click();
  await page.waitForTimeout(150);
  assert.equal(await page.evaluate(() => window.__prototype.stageName), "已签约");
  assert.equal(await member.isDisabled(), false);
  rec("R2", "未签约时转为会员", "置灰", "置灰", "evidence/AC1-progress-bar.png");
  rec("R2", "已签约后转为会员", "可点", await member.isDisabled() ? "置灰" : "可点", "evidence/tests.log");
  await ctx.close();
});

test("AC4 三种状态各一帧：无跟进空态 / 带看未安排 / 保存失败", async () => {
  const a = await open("empty");
  assert.equal(await a.page.locator("#fuEmpty").isVisible(), true);
  assert.equal(await a.page.locator("#fuList li").count(), 0);
  assert.match(await a.page.locator("#fuEmpty h3").innerText(), /还没有跟进记录/);
  rec("AC4", "无跟进记录空态", "空态块可见且列表 0 条", "空态块可见，列表 " + (await a.page.locator("#fuList li").count()) + " 条", "evidence/AC4-a-empty-followups.png", true);
  await a.ctx.close();
  const b = await open("viewing_none");
  assert.equal(await b.page.locator("#viewingEmpty").isVisible(), true);
  assert.equal(await b.page.locator("#viewingForm").isVisible(), false);
  assert.match(await b.page.locator("#viewingEmpty h3").innerText(), /带看未安排/);
  rec("AC4", "带看未安排", "空态卡片可见、表单隐藏", "空态卡片可见，表单隐藏", "evidence/AC4-b-viewing-unscheduled.png", true);
  await b.ctx.close();
  const c = await open("savefail");
  assert.equal(await c.page.locator("#fuSaveErr").isVisible(), true);
  const before = await c.page.evaluate(() => window.__prototype.followUpCount);
  await c.page.click("#fuSubmit");
  await c.page.waitForTimeout(700);
  assert.equal(await c.page.locator("#fuSaveErr").isVisible(), true);
  assert.match(await c.page.locator("#fuSaveErrText").innerText(), /保存失败：网络超时/);
  assert.equal(await c.page.evaluate(() => window.__prototype.followUpCount), before);
  rec("AC4", "保存失败", "错误条可见且列表不新增", "错误条可见，保存前后均为 " + before + " 条", "evidence/AC4-c-save-failure.png", true);
  await c.ctx.close();
});

test("加载与报错状态可复现、可恢复", async () => {
  const a = await open("loading");
  assert.equal(await a.page.locator("#loadingVeil").isVisible(), true);
  assert.equal(await a.page.locator("#pageRoot").getAttribute("aria-busy"), "true");
  rec("AC4", "加载中状态", "加载遮罩可见、aria-busy=true", "遮罩可见，aria-busy=" + (await a.page.locator("#pageRoot").getAttribute("aria-busy")), "evidence/tests.log", true);
  await a.ctx.close();
  const b = await open("error");
  assert.equal(await b.page.locator("#errorState").isVisible(), true);
  assert.equal(await b.page.locator("#pageRoot").isVisible(), false);
  assert.match(await b.page.locator("#errCode").innerText(), /LEAD-DETAIL-5002/);
  await b.page.click("#errRetry");
  await b.page.waitForTimeout(250);
  assert.equal(await b.page.locator("#pageRoot").isVisible(), true);
  assert.equal(await b.page.locator("#errorState").isVisible(), false);
  rec("AC4", "报错状态", "错误页可见并可重试恢复", "错误页可见，重试后回到正常页", "evidence/tests.log", true);
  await b.ctx.close();
});
