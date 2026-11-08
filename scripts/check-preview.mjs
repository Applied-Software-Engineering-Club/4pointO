// Local browser verification, using an installed Chrome (no packages or downloads).
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

const base = process.argv[2] || "http://127.0.0.1:3000";
const chromePath = process.env.CHROME_PATH || "C:/Program Files/Google/Chrome/Application/chrome.exe";
const output = await mkdtemp(join(tmpdir(), "4pointo-dashboard-"));
const chrome = spawn(chromePath, ["--headless=new", "--no-first-run", "--no-default-browser-check", "--disable-background-networking", "--remote-debugging-port=9337", `--user-data-dir=${join(output, "browser")}`, "about:blank"], { windowsHide: true, stdio: "ignore" });
const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
let socket;
let sequence = 0;
const pending = new Map();
const network = [];
const exceptions = [];
const checks = [];
try {
  let browser;
  for (let i = 0; i < 40; i++) {
    try { browser = await (await fetch("http://127.0.0.1:9337/json/version")).json(); break; } catch { await delay(250); }
  }
  assert(browser, "Chrome debugging endpoint is available");
  socket = new WebSocket(browser.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => { socket.onopen = resolve; socket.onerror = reject; });
  socket.onmessage = ({ data }) => {
    const message = JSON.parse(data);
    if (message.id) {
      const request = pending.get(message.id);
      pending.delete(message.id);
      if (message.error) request?.reject(new Error(JSON.stringify(message.error)));
      else request?.resolve(message.result);
    }
    if (message.method === "Network.requestWillBeSent") network.push(message.params.request.url);
    if (message.method === "Runtime.exceptionThrown") exceptions.push(message.params.exceptionDetails.text + ": " + (message.params.exceptionDetails.exception?.description || ""));
    if (message.method === "Log.entryAdded" && message.params.entry.level === "error") console.error("Browser log:", message.params.entry.text);
  };
  function send(method, params = {}, sessionId) {
    return new Promise((resolve, reject) => {
      const id = ++sequence;
      pending.set(id, { resolve, reject });
      socket.send(JSON.stringify({ id, method, params, ...(sessionId ? { sessionId } : {}) }));
    });
  }
  const { targetId } = await send("Target.createTarget", { url: "about:blank" });
  const { sessionId } = await send("Target.attachToTarget", { targetId, flatten: true });
  const cdp = (method, params) => send(method, params, sessionId);
  await cdp("Page.enable"); await cdp("Runtime.enable"); await cdp("Network.enable"); await cdp("Log.enable");
  async function evaluate(expression) {
    const result = await cdp("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true });
    if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description || expression);
    return result.result.value;
  }
  async function until(expression) {
    for (let i = 0; i < 120; i++) { if (await evaluate(expression)) return; await delay(250); }
    throw new Error(`Timed out: ${expression}`);
  }
  async function navigate(path = "/", selector = ".dashboard") {
    await cdp("Page.navigate", { url: base + path });
    await until(`!!document.querySelector(${JSON.stringify(selector)})`);
    await evaluate("document.fonts.ready.then(() => true)");
    await delay(450);
    if (selector === ".dashboard") await until("Object.keys(document.querySelector('.greeting-actions button')).some(x=>x.startsWith('__reactProps'))");
  }
  async function click(selector) { assert(await evaluate(`!!document.querySelector(${JSON.stringify(selector)})`), `Control exists: ${selector}`); await evaluate(`document.querySelector(${JSON.stringify(selector)}).click()`); await delay(180); }
  async function screenshot(name) { const { data } = await cdp("Page.captureScreenshot", { format: "png", captureBeyondViewport: true }); await writeFile(join(output, `${name}.png`), Buffer.from(data, "base64")); }
  await cdp("Emulation.setDeviceMetricsOverride", { width: 1366, height: 768, deviceScaleFactor: 1, mobile: false });
  await navigate();
  assert.equal(await evaluate("document.querySelectorAll('.dashboard-card').length"), 8);
  assert.equal(await evaluate("document.querySelectorAll('.app-dock').length"), 0);
  for (const [width, height, name] of [[1366, 768, "desktop"], [1024, 768, "desktop-reference"], [834, 1112, "tablet"], [390, 844, "mobile"], [320, 740, "small-mobile"]]) {
    await cdp("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile: width < 600 });
    await delay(250);
    assert(await evaluate("document.documentElement.scrollWidth <= innerWidth"), `${name}: no overflow`);
    await screenshot(name);
  }
  await cdp("Emulation.setDeviceMetricsOverride", { width: 1366, height: 900, deviceScaleFactor: 1, mobile: false });
  await click(".greeting-actions button:last-child");
  assert.equal(await evaluate("document.querySelectorAll('.widget-edit-bar').length"), 8);
  await click("button[aria-label='Resize Grades & GPA']");
  assert(await evaluate("document.querySelector('#widget-gpa').classList.contains('size-expanded')"));
  await click("button[aria-label='Hide Personal notes']");
  assert.equal(await evaluate("document.querySelectorAll('.dashboard-card').length"), 7);
  await navigate();
  assert.equal(await evaluate("document.querySelectorAll('.dashboard-card').length"), 7);
  assert(await evaluate("document.querySelector('#widget-gpa').classList.contains('size-expanded')"));
  await click(".greeting-actions button:last-child");
  await evaluate("Array.from(document.querySelectorAll('.customize-actions button')).find(x=>x.innerText.includes('Restore')).click()");
  await delay(200);
  await evaluate("document.querySelector('.drag-handle').focus()");
  async function key(key, code, vk) { await cdp("Input.dispatchKeyEvent", { type: "keyDown", key, code, windowsVirtualKeyCode: vk }); await cdp("Input.dispatchKeyEvent", { type: "keyUp", key, code, windowsVirtualKeyCode: vk }); await delay(250); }
  const beforeLayout = await evaluate("localStorage.getItem('4pointo.demo.v1.layout.overview.v2')");
  await key(" ", "Space", 32); await key("ArrowDown", "ArrowDown", 40); await key(" ", "Space", 32);
  assert.notEqual(await evaluate("localStorage.getItem('4pointo.demo.v1.layout.overview.v2')"), beforeLayout, "Keyboard reorders and persists widgets");
  await evaluate("Array.from(document.querySelectorAll('.customize-actions button')).find(x=>x.innerText.includes('Restore')).click()"); await delay(200);
  await evaluate("window.scrollTo(0,0)");
  const drag = await evaluate("(() => { const a=document.querySelector('#widget-next .drag-handle').getBoundingClientRect(), b=document.querySelector('#widget-notes').getBoundingClientRect(); return {x:a.x+a.width/2,y:a.y+a.height/2,tx:b.x+b.width/2,ty:b.y+b.height/2}; })()");
  await cdp("Input.dispatchMouseEvent", {type:"mousePressed",x:drag.x,y:drag.y,button:"left",clickCount:1});
  for(let step=1;step<=12;step++) { await cdp("Input.dispatchMouseEvent",{type:"mouseMoved",x:drag.x+(drag.tx-drag.x)*step/12,y:drag.y+(drag.ty-drag.y)*step/12,buttons:1}); await delay(35); }
  await cdp("Input.dispatchMouseEvent",{type:"mouseReleased",x:drag.tx,y:drag.ty,button:"left",clickCount:1}); await delay(250);
  assert.equal(await evaluate("JSON.parse(localStorage.getItem('4pointo.demo.v1.layout.overview.v2')).find(x=>x.id==='next').column"),2,"Pointer drag moves widgets across columns");
  await evaluate("Array.from(document.querySelectorAll('.customize-actions button')).find(x=>x.innerText.includes('Restore')).click()"); await delay(200);
  await click(".customize-actions .button");
  await click(".assignment-list input");
  assert.equal(await evaluate("document.querySelector('.assignment-tabs button').innerText.includes('2')"), true);
  await click(".assignment-tabs button:last-child");
  assert.equal(await evaluate("document.querySelectorAll('.assignment-list li').length"), 2);
  await evaluate(`(() => { const el=document.querySelector('#personal-note'); Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,'value').set.call(el,'Remember the coffee.'); el.dispatchEvent(new Event('input',{bubbles:true})); })()`);
  await navigate();
  assert.equal(await evaluate("document.querySelector('#personal-note').value"), "Remember the coffee.");
  await click(".week-days button:nth-child(2)");
  assert(await evaluate("document.querySelector('.calendar-events').innerText.includes('Computer architecture')"));
  await click(".greeting-actions button:first-child");
  assert.equal(await evaluate("document.querySelectorAll('.dashboard-card').length"), 2);
  await click(".timer-start"); await delay(1300);
  assert.notEqual(await evaluate("document.querySelector('.timer-value').innerText"), "25:00");
  await click(".timer-start");
  const paused = await evaluate("document.querySelector('.timer-value').innerText"); await delay(1100);
  assert.equal(await evaluate("document.querySelector('.timer-value').innerText"), paused);
  await click(".focus-actions .icon-button");
  assert.equal(await evaluate("document.querySelector('.timer-value').innerText"), "25:00");
  await navigate('/?view=academic');
  assert.equal(await evaluate("document.querySelectorAll('.dashboard-card').length"), 6); await screenshot('academic');
  await navigate('/?view=personal');
  assert.equal(await evaluate("document.querySelectorAll('.dashboard-card').length"), 3); await screenshot('personal');
  checks.push("Responsive layouts; widget hide, resize, keyboard reorder and persistence; assignment filters; note persistence; calendar selection; focus start/pause/reset; distinct workspaces");
  await navigate('/gpa-calc', '.grades-workspace');
  await until("Object.keys(document.querySelector('.grades-heading button')).some(x=>x.startsWith('__reactProps'))");
  const originalGpa = await evaluate("document.querySelector('.comparison-numbers strong').innerText");
  await click(".grade-buttons button:nth-child(13)");
  assert.notEqual(await evaluate("document.querySelector('.comparison-numbers strong').innerText"), originalGpa);
  await click(".grades-heading .button.dark");
  assert.equal(await evaluate("document.querySelectorAll('.scenario-card').length"), 1);
  await navigate('/gpa-calc', '.grades-workspace');
  await click(".scenario-card");
  assert.notEqual(await evaluate("document.querySelector('.comparison-numbers strong').innerText"), originalGpa);
  await click(".grades-heading .button:not(.dark)");
  assert.equal(await evaluate("document.querySelector('.comparison-numbers strong').innerText"), originalGpa);
  await screenshot('grades-scenarios');
  await cdp("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  assert(await evaluate("document.documentElement.scrollWidth <= innerWidth"), "Mobile GPA has no overflow"); await screenshot('grades-mobile');
  await click(".grades-toolbar nav button:first-child");
  assert.equal(await evaluate("document.querySelectorAll('.gpa-page li').length"), 5);
  await evaluate("Array.from(document.querySelectorAll('.gpa-page button')).find(x=>x.innerText==='Add').click()");
  await until("!!document.querySelector('dialog[open]')");
  await evaluate("document.querySelector('dialog[open]').close()");
  checks.push("GPA recalculation, saved scenario reload/reset, responsive grades view and original add-course dialog");
  await navigate('/course-planner', 'main');
  assert(await evaluate("document.querySelector('main').innerText.includes('Course Planner')"));
  await click("button[aria-label='Search workspace']");
  assert(await evaluate("document.querySelector('.search-dialog').open"));
  await click("button[aria-label='Close search']");
  await click("button[aria-label='Notifications']");
  assert(await evaluate("!!document.querySelector('.notification-panel')"));
  await click("button[aria-label='Notifications']");
  checks.push("Pointer dragging across columns, course planner route, workspace search and notifications");
  for (const path of ["/syllabus-tracker", "/syllabus-tracker?tab=calendar", "/grade-calc", "/example"]) {
    await navigate(path, ".preview-unavailable");
    assert(await evaluate("document.body.innerText.includes('unavailable in the isolated preview')"));
  }
  const callback = await fetch(base + "/auth/callback?code=demo", { redirect: "manual" });
  assert.equal(callback.status, 307);
  const mutation = await fetch(base + "/", { method: "POST", body: "preview-check" });
  assert.equal(mutation.status, 403);
  assert(mutation.headers.get("content-type")?.includes("text"));
  const response = await fetch(base);
  assert(response.headers.get("content-security-policy")?.includes("connect-src 'self'"));
  const external = network.filter((url) => /^https?:/.test(url) && !["127.0.0.1", "localhost"].includes(new URL(url).hostname));
  assert.deepEqual(external, [], "No remote requests across the preview and linked pages");
  assert.deepEqual(exceptions, [], "No browser runtime exceptions");
  checks.push("Linked tools and auth callback are safe; POST actions blocked; no remote browser requests or runtime exceptions");
  const report = { passed: true, checks, requestCount: network.length, externalRequests: external, exceptions, output };
  await writeFile(join(output, "report.json"), JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report, null, 2));
} catch (error) {
  console.error(error);
  console.error(JSON.stringify({ exceptions, requests: network.slice(-12) }, null, 2));
  console.error(`Browser evidence: ${output}`);
  process.exitCode = 1;
} finally {
  socket?.close();
  chrome.kill();
}
