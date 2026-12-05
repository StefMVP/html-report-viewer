#!/usr/bin/env node
// Make the README media in docs/readme/ from the fictional demo reports in tests/fixtures/demo.
// Usage: node scripts/readme-media.mjs
// Needs Python 3.11+, the playwright npm package (set NODE_PATH to its node_modules folder),
// ImageMagick and ffmpeg with libwebp. Set CHROMIUM to use a system Chromium.
// The viewer has one light theme. The dark images put the same capture in a dark window.
import { spawn, spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const { chromium } = createRequire(import.meta.url)("playwright");
const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = join(ROOT, "docs/readme");
const tmp = mkdtempSync(join(tmpdir(), "hrv-media-"));
mkdirSync(OUT, { recursive: true });
const wait = (ms) => new Promise((done) => setTimeout(done, ms));
const run = (cmd, ...args) => {
  const r = spawnSync(cmd, args, { encoding: "utf8" });
  if (r.status) throw new Error(`${cmd}: ${r.stderr}`);
};

// The demo fixture serves the fictional reports on free loopback ports.
const fixture = spawn("python3", ["tests/browser_fixture.py", "--demo"], {
  cwd: ROOT,
  stdio: ["ignore", "pipe", "ignore"],
});
process.on("exit", () => fixture.kill("SIGINT"));
const base = await new Promise((resolve, reject) => {
  let text = "";
  fixture.stdout.on("data", (chunk) => {
    text += chunk;
    if (text.includes("\n")) resolve(JSON.parse(text.split("\n")[0]).viewer);
  });
  fixture.on("exit", (code) => reject(new Error(`Demo fixture exited with ${code}`)));
});

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined });
const W = 1280, H = 800;
const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 2 });
page.setDefaultTimeout(15000);
const rows = page.locator("#list .report");
const titles = () => rows.locator(".report-title").allTextContents();

async function open(query = "") {
  await page.goto(base + "/" + query);
  await page.evaluate(() => localStorage.clear());
  await page.goto(base + "/" + query);
  await rows.nth(0).waitFor();
}
async function report(title, heading) {
  await rows.filter({ hasText: title }).first().click();
  await page.frameLocator("#frame").getByRole("heading", { name: heading }).waitFor();
  await wait(500);
}
async function shot(name) {
  const file = join(tmp, name + ".png");
  await page.screenshot({ path: file });
  return file;
}

// ---------- stills ----------
await open();
const all = await titles();
if (all.length !== 9 || all[0] !== "Task board · drag and drop verification")
  throw new Error("The demo catalog is not the expected sample data: " + all.join(", "));
await report("drag and drop", "Moving tasks keeps their state");
const reports = await shot("reports");

await open();
await page.locator("#search").fill("verification");
await wait(200);
if ((await rows.count()) >= all.length) throw new Error("Search did not filter the sample reports");
await rows.filter({ hasText: "Keyboard navigation" }).locator("xpath=..").locator(".pin").click();
await report("Offline mode", "Changes survive a lost connection");
const search = await shot("search");

await open();
await page.locator("#type").selectOption("Mockup");
await report("Task detail", "Edit a task without leaving the board");
const mockup = await shot("mockup");

const phone = await browser.newPage({
  viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true,
});
await phone.goto(base + "/");
await phone.locator("#list .report").nth(8).waitFor();
await wait(300);
const phoneList = join(tmp, "phone.png");
await phone.screenshot({ path: phoneList });
await phone.close();

// ---------- frames ----------
const dataUrl = (file) => `data:image/png;base64,${readFileSync(file).toString("base64")}`;
const FONT = `system-ui,-apple-system,"Segoe UI",sans-serif`;
const frame = await browser.newPage({ deviceScaleFactor: 2 });
// A browser window with a title bar. The address shows the default local address.
const windowHtml = (img, dark, width) => `
  <div class="win ${dark ? "dark" : ""}" style="width:${width}px">
    <div class="bar"><i></i><i></i><i></i><span>localhost:8766</span></div>
    ${img ? `<img src="${img}" style="width:${width}px">` : `<div class="hole" style="height:${(width * H) / W}px"></div>`}
  </div>`;
const WINDOW_CSS = `
  .win{border-radius:12px;overflow:hidden;border:1px solid #d0d7de;background:#fff;box-shadow:0 18px 50px rgba(15,23,42,.16)}
  .win.dark{border-color:#3d444d;background:#151b23;box-shadow:0 18px 50px rgba(0,0,0,.5)}
  .bar{height:38px;display:flex;align-items:center;gap:8px;padding:0 14px;background:#f3f5f8;border-bottom:1px solid #d0d7de}
  .dark .bar{background:#212830;border-color:#3d444d}
  .bar i{width:12px;height:12px;border-radius:50%;background:#d0d7de}.dark .bar i{background:#4a525c}
  .bar span{margin-left:14px;flex:0 1 360px;height:24px;display:flex;align-items:center;border-radius:6px;padding:0 12px;font:13px ${FONT};color:#59636e;background:#fff;border:1px solid #d0d7de}
  .dark .bar span{color:#9198a1;background:#151b23;border-color:#3d444d}
  .win img{display:block}.hole{background:#000}`;
async function render(html, width, height, out) {
  await frame.setViewportSize({ width, height });
  await frame.setContent(`<!doctype html><style>*{margin:0;box-sizing:border-box}
    html,body{background:transparent}body{width:${width}px;height:${height}px;padding:24px 28px 40px}${WINDOW_CSS}</style>${html}`);
  await frame.evaluate(() => Promise.all([...document.images].map((i) => i.decode())));
  await frame.screenshot({ path: out, omitBackground: true });
  run("magick", out, "-strip", out);
}
const innerW = 1120, winH = 24 + 38 + (innerW * H) / W + 2 + 40;
for (const [name, file] of Object.entries({ reports, search, mockup })) {
  for (const dark of [false, true])
    await render(windowHtml(dataUrl(file), dark, innerW), innerW + 56, winH,
      join(OUT, `${name}-${dark ? "dark" : "light"}.png`));
}
// Phone: a slim bezel with round corners.
const PW = 300, PH = Math.round((PW * 844) / 390);
for (const dark of [false, true]) {
  await render(`<div style="margin:0 auto;width:${PW + 20}px;padding:10px;border-radius:44px;background:${dark ? "#0b0d10" : "#1f2328"};
      box-shadow:0 18px 50px rgba(15,23,42,${dark ? ".5" : ".2"});border:1px solid ${dark ? "#3d444d" : "#1f2328"}">
      <img src="${dataUrl(phoneList)}" style="display:block;width:${PW}px;height:${PH}px;border-radius:34px"></div>`,
    PW + 20 + 56, PH + 20 + 64, join(OUT, `phone-${dark ? "dark" : "light"}.png`));
}

// ---------- banner ----------
await frame.setViewportSize({ width: 1280, height: 560 });
await frame.setContent(`<!doctype html><style>*{margin:0;box-sizing:border-box}
  body{width:1280px;height:560px;overflow:hidden;font-family:${FONT};background:#0f1419;color:#f0f3f6;position:relative}
  .glow{position:absolute;inset:0;background:radial-gradient(640px 420px at 85% 20%,rgba(56,139,253,.20),transparent 70%),radial-gradient(520px 360px at 5% 100%,rgba(63,185,80,.12),transparent 70%)}
  .copy{position:absolute;left:72px;top:160px;width:460px}
  .name{font-size:21px;font-weight:600;color:#9198a1}
  h1{font-size:44px;line-height:1.1;font-weight:700;letter-spacing:-.03em;margin:22px 0 18px}h1 span{color:#58a6ff}
  p{font-size:20px;line-height:1.45;color:#9198a1}
  .shot{position:absolute;left:580px;top:64px;width:900px}${WINDOW_CSS}</style>
  <div class="glow"></div>
  <div class="copy"><div class="name">HTML report viewer</div><h1>Every HTML report<br><span>in one place.</span></h1>
  <p>Find, read and share the reports that your coding agents write.</p></div>
  <div class="shot">${windowHtml(dataUrl(reports), true, 900)}</div>`);
await frame.evaluate(() => Promise.all([...document.images].map((i) => i.decode())));
const bannerRaw = join(tmp, "banner.png");
await frame.screenshot({ path: bannerRaw });
run("magick", bannerRaw, "(", "+clone", "-alpha", "extract", "-fill", "black", "-colorize", "100",
  "-fill", "white", "-draw", "roundrectangle 0,0 %[fx:w-1],%[fx:h-1] 36,36", ")",
  "-alpha", "off", "-compose", "CopyOpacity", "-composite", "-strip", join(OUT, "banner.png"));

// ---------- demo animation ----------
// The window frame without a picture; the frames go into its hole.
const AW = 960, AH = (AW * H) / W, PAD_X = 28, PAD_TOP = 24 + 1 + 38;
const chrome = join(tmp, "chrome.png");
await frame.setViewportSize({ width: AW + 56, height: PAD_TOP + AH + 1 + 40 });
await frame.setContent(`<!doctype html><style>*{margin:0;box-sizing:border-box}html,body{background:transparent}
  body{padding:24px 28px 40px}${WINDOW_CSS}</style>${windowHtml("", true, AW)}`);
await frame.screenshot({ path: chrome, omitBackground: true, scale: "css" });

await page.setViewportSize({ width: W, height: H });
await open();
const frames = [];
let recording = true;
const recorder = (async () => {
  while (recording) {
    const file = join(tmp, `f${String(frames.length).padStart(4, "0")}.png`);
    await page.screenshot({ path: file, scale: "css" });
    frames.push({ file, t: performance.now() });
  }
})();
const type = async (text) => {
  for (const ch of text) { await page.locator("#search").press(ch === " " ? "Space" : ch); await wait(90); }
};
await wait(1400);
await report("drag and drop", "Moving tasks keeps their state");
await wait(1800);
await page.frameLocator("#frame").locator("body").hover();
await page.mouse.wheel(0, 520);
await wait(1600);
await page.locator("#search").click();
await type("plan");
await wait(900);
await report("Workspace search", "Find a task without opening every project");
await wait(2000);
await page.locator("#search").fill("");
await wait(300);
await page.locator("#type").selectOption("Mockup");
await wait(700);
await report("Task detail", "Edit a task without leaving the board");
await wait(2200);
recording = false;
await recorder;

const list = frames
  .map((x, i) => `file '${x.file}'\nduration ${(((frames[i + 1]?.t ?? x.t + 1500) - x.t) / 1000).toFixed(3)}`)
  .join("\n");
writeFileSync(join(tmp, "frames.txt"), `${list}\nfile '${frames.at(-1).file}'\n`);
const total = ((frames.at(-1).t - frames[0].t) / 1000 + 1.5).toFixed(2);
run("ffmpeg", "-loglevel", "error", "-y", "-f", "concat", "-safe", "0", "-i", join(tmp, "frames.txt"),
  "-loop", "1", "-t", total, "-i", chrome,
  "-filter_complex", `[0:v]fps=20,scale=${AW}:${AH}:flags=lanczos[s];[1:v][s]overlay=${PAD_X + 1}:${PAD_TOP}:format=auto`,
  "-c:v", "libwebp_anim", "-lossless", "0", "-quality", "80", "-loop", "0", join(OUT, "demo.webp"));

console.log(`${frames.length} frames, ${total} s -> ${OUT}`);
await browser.close();
fixture.kill("SIGINT");
rmSync(tmp, { recursive: true, force: true });
