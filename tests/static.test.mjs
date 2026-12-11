// 静态自检：单文件自包含、必备元素与规则文案齐全、无密钥形态、无外链依赖。
// 不依赖任何第三方包：node --test tests/static.test.mjs 即可单独跑通。
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const file = path.join(root, "prototype.html");
const html = fs.readFileSync(file, "utf8");
const bytes = fs.statSync(file).size;

const STAGES = ["新线索", "已联系", "已带看", "报价中", "已签约"];
const REASONS = ["无需求", "预算不符", "已选竞品", "联系不上"];
const STATES = ["normal", "empty", "viewing_none", "loading", "savefail", "error"];

test("单文件、无外链依赖", () => {
  assert.ok(bytes > 20000 && bytes < 262144, "prototype.html 体积应在 20KB–256KB 之间，实测 " + bytes);
  assert.equal(/<script[^>]+src=/i.test(html), false, "不应有外部 script");
  assert.equal(/<link[^>]+href=/i.test(html), false, "不应有外部样式表");
  assert.equal(/@import/i.test(html), false, "不应有 CSS @import");
  assert.equal(/(src|href)\s*=\s*["\x27]https?:/i.test(html), false, "不应引用 http(s) 资源");
  assert.equal(/url\(\s*["\x27]?https?:/i.test(html), false, "CSS 不应引用 http(s) 资源");
  assert.equal(/<iframe/i.test(html), false, "原型页面内不应有 iframe");
});

test("5 个阶段文案齐全且顺序正确", () => {
  const m = html.match(/var STAGES = \[([^\]]+)\]/);
  assert.ok(m, "应存在 STAGES 阶段定义");
  const parsed = m[1].split(",").map((s) => s.trim().replace(/^"|"$/g, ""));
  assert.deepEqual(parsed, STAGES, "阶段定义应为 " + STAGES.join(" → "));
});

test("4 个无效原因齐全", () => {
  for (const r of REASONS) assert.ok(html.includes(r), "缺少无效原因 " + r);
});

test("6 个原型状态均可深链切换", () => {
  for (const s of STATES) assert.ok(html.includes('"' + s + '"'), "缺少状态 " + s);
  assert.match(html, /URLSearchParams\(location\.search\)/, "应支持 ?state= 深链");
});

test("两条硬规则文案存在", () => {
  assert.match(html, /未录入跟进记录/, "缺少「未录跟进不能推进到已联系」的原因文案");
  assert.match(html, /带看未完成/, "缺少「未完成带看不能推进到报价中」的原因文案");
  assert.match(html, /至少录入 1 条跟进记录/, "缺少 AC2 的具体原因");
  assert.match(html, /录入带看结果（满意 \/ 一般 \/ 不满意）/, "缺少 AC3 相关的带看完成条件");
});

test("金额按元显示、底层按分存整数", () => {
  assert.match(html, /金额（元）/, "表头应标注金额单位为元");
  assert.match(html, /amountFen/, "数据字段应按分存储");
  assert.match(html, /minimumFractionDigits:2/, "元显示应保留两位小数");
});

test("无密钥与凭证形态", () => {
  const bad = [/cph_[A-Za-z0-9]{6,}/, /ghp_[A-Za-z0-9]{6,}/, /gho_[A-Za-z0-9]{6,}/, /sk-[A-Za-z0-9]{12,}/, /Authorization:\s*Bearer/i, /-----BEGIN [A-Z ]*PRIVATE KEY-----/];
  for (const p of bad) assert.equal(p.test(html), false, "命中疑似密钥形态 " + p);
});

test("不出现真实个人信息字段与敏感配置", () => {
  const forbidden = [/localhost/i, /127\.0\.0\.1/, /0\.0\.0\.0/, /[A-Za-z]:\\\\AI/, /token=/i];
  for (const p of forbidden) assert.equal(p.test(html), false, "命中不应出现的串 " + p);
});
