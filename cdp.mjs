// CDP driver for Salt & Thunder: screenshots of ?shot= scenes and interactive
// playtests in real Chromium, over --remote-debugging-pipe (the sandbox wrapper
// blocks --remote-debugging-port). Node 22 built-in WebSocket not needed; the
// pipe speaks JSON lines separated by NUL bytes.
// Usage:
//   node cdp.mjs shot <shotname> <outfile.jpg> [seed] [port]
//   node cdp.mjs playtest <outdir> [port]
// The game server must already be running (node serve.ts --port <port>).
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';

const CHROME = '/home/hatch/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function launchPipe() {
  const chrome = spawn(CHROME, [
    '--headless=new', '--disable-gpu', '--no-sandbox', '--hide-scrollbars',
    '--window-size=1280,480', '--remote-debugging-pipe',
    '--user-data-dir=/tmp/salt25d-shell-profile',
  ], { stdio: ['ignore', 'pipe', 'pipe', 'pipe', 'pipe'] });
  chrome.stderr.on('data', () => {});
  const toChrome = chrome.stdio[3];
  const fromChrome = chrome.stdio[4];
  let buf = Buffer.alloc(0);
  let nextId = 1;
  const pending = new Map();
  const consoleErrors = [];
  const exceptions = [];
  let sessionId = null;
  fromChrome.on('data', (chunk) => {
    buf = Buffer.concat([buf, chunk]);
    let idx;
    while ((idx = buf.indexOf(0)) !== -1) {
      const raw = buf.subarray(0, idx).toString('utf8');
      buf = buf.subarray(idx + 1);
      if (!raw.trim()) continue;
      let msg;
      try { msg = JSON.parse(raw); } catch { continue; }
      if (msg.id && pending.has(msg.id)) {
        const { resolve, reject } = pending.get(msg.id);
        pending.delete(msg.id);
        if (msg.error) reject(new Error(msg.error.message));
        else resolve(msg.result);
      } else if (msg.method === 'Runtime.consoleAPICalled' && msg.params.type === 'error') {
        consoleErrors.push(msg.params.args.map((a) => a.value ?? a.description ?? '').join(' '));
      } else if (msg.method === 'Runtime.exceptionThrown') {
        exceptions.push(msg.params.exceptionDetails?.exception?.description ?? msg.params.exceptionDetails?.text ?? 'exception');
      } else if (msg.method === 'Log.entryAdded' && msg.params.entry.level === 'error') {
        consoleErrors.push(msg.params.entry.text);
      }
    }
  });
  const send = (method, params = {}, session = sessionId) => new Promise((resolve, reject) => {
    const id = nextId++;
    pending.set(id, { resolve, reject });
    const msg = { id, method, params };
    if (session) msg.sessionId = session;
    toChrome.write(JSON.stringify(msg) + '\0');
    setTimeout(() => { if (pending.has(id)) { pending.delete(id); reject(new Error('timeout ' + method)); } }, 30000);
  });
  return { chrome, send, consoleErrors, exceptions, setSession: (id) => { sessionId = id; } };
}

async function openPage(client, url) {
  const { send, setSession } = client;
  const target = await send('Target.createTarget', { url: 'about:blank' }, null);
  const attached = await send('Target.attachToTarget', { targetId: target.targetId, flatten: true }, null);
  setSession(attached.sessionId);
  await send('Runtime.enable');
  await send('Page.enable');
  await send('Log.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 480, deviceScaleFactor: 1, mobile: false });
  await send('Page.navigate', { url });
}

async function waitForShotReady(send, timeoutMs = 20000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    const res = await send('Runtime.evaluate', { expression: 'window.__shotReady === true', returnByValue: true });
    if (res.result.value) return true;
    await sleep(200);
  }
  return false;
}

async function evalJs(send, expression) {
  const res = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
  if (res.exceptionDetails) throw new Error(res.exceptionDetails.text + ' ' + (res.exceptionDetails.exception?.description ?? ''));
  return res.result.value;
}

async function screenshot(send, out, quality = 82) {
  const res = await send('Page.captureScreenshot', { format: 'jpeg', quality });
  writeFileSync(out, Buffer.from(res.data, 'base64'));
}

async function key(send, type, code, keyName) {
  await send('Input.dispatchKeyEvent', { type, code, key: keyName, windowsVirtualKeyCode: keyName.length === 1 ? keyName.toUpperCase().charCodeAt(0) : 32 });
}

async function shotMode(shotName, out, seed, gamePort) {
  const client = launchPipe();
  try {
    await openPage(client, `http://127.0.0.1:${gamePort}/?shot=${shotName}&seed=${seed}`);
    const ready = await waitForShotReady(client.send);
    await sleep(300);
    await screenshot(client.send, out);
    console.log(JSON.stringify({ shot: shotName, ready, consoleErrors: client.consoleErrors, exceptions: client.exceptions }));
  } finally {
    client.chrome.kill('SIGKILL');
  }
}

async function playtestMode(outdir, gamePort) {
  mkdirSync(outdir, { recursive: true });
  const client = launchPipe();
  const { send } = client;
  try {
    await openPage(client, `http://127.0.0.1:${gamePort}/?seed=7`);
    await sleep(1500);
    const report = {};
    const state = () => evalJs(send, `(() => { const w = window.__saltThunder; return { ui: w.getScreen(), world: w.world.screen, hull: Math.round(w.world.player.hull), gold: w.world.crew.gold, knots: +w.world.knots.toFixed(1), powder: w.world.player.powder, enemyHull: w.world.enemies.map(e => Math.round(e.hull)), stormIn: Math.round(w.world.sea.stormIn) }; })()`);
    report.title = await state();
    await key(send, 'keyDown', 'Space', ' ');
    await key(send, 'keyUp', 'Space', ' ');
    await sleep(800);
    report.afterStart = await state();
    const heading0 = await evalJs(send, `window.__saltThunder.world.player.heading`);
    await key(send, 'keyDown', 'KeyA', 'a');
    await sleep(2000);
    await key(send, 'keyUp', 'KeyA', 'a');
    const headingA = await evalJs(send, `window.__saltThunder.world.player.heading`);
    await key(send, 'keyDown', 'KeyD', 'd');
    await sleep(2000);
    await key(send, 'keyUp', 'KeyD', 'd');
    const headingD = await evalJs(send, `window.__saltThunder.world.player.heading`);
    report.steer = { heading0: +heading0.toFixed(2), afterA: +headingA.toFixed(2), afterD: +headingD.toFixed(2) };
    await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 900, y: 200 });
    await sleep(300);
    const powder0 = await evalJs(send, `window.__saltThunder.world.player.powder`);
    await send('Input.dispatchMouseEvent', { type: 'mousePressed', x: 900, y: 200, button: 'left', clickCount: 1 });
    await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: 900, y: 200, button: 'left', clickCount: 1 });
    await sleep(300);
    const powder1 = await evalJs(send, `window.__saltThunder.world.player.powder`);
    report.fire = { powderBefore: powder0, powderAfter: powder1, balls: await evalJs(send, `window.__saltThunder.world.cannons.balls.length`) };
    await screenshot(send, `${outdir}/play-mid.jpg`);
    const surge0 = await evalJs(send, `window.__saltThunder.world.surge.ready`);
    await key(send, 'keyDown', 'KeyQ', 'q');
    await key(send, 'keyUp', 'KeyQ', 'q');
    await sleep(400);
    const surge1 = await evalJs(send, `window.__saltThunder.world.surge.ready`);
    const surgeCd = await evalJs(send, `window.__saltThunder.world.surge.cooldown`);
    report.surge = { readyBefore: surge0, readyAfter: surge1, cooldown: +surgeCd.toFixed(1) };
    await key(send, 'keyDown', 'KeyM', 'm');
    await key(send, 'keyUp', 'KeyM', 'm');
    await sleep(400);
    report.chartOpen = await evalJs(send, `window.__saltThunder.getScreen()`);
    await screenshot(send, `${outdir}/play-chart.jpg`);
    await key(send, 'keyDown', 'KeyM', 'm');
    await key(send, 'keyUp', 'KeyM', 'm');
    await sleep(400);
    report.chartClosed = await evalJs(send, `window.__saltThunder.getScreen()`);
    await evalJs(send, `(() => { const w = window.__saltThunder; w.world.crew.gold = 812; w.world.player.x = 2360; w.world.player.y = 520; return true; })()`);
    await sleep(1500);
    report.win = await state();
    await screenshot(send, `${outdir}/play-win.jpg`);
    await key(send, 'keyDown', 'Space', ' ');
    await key(send, 'keyUp', 'Space', ' ');
    await sleep(500);
    report.afterRestart = await state();
    await evalJs(send, `(() => { const w = window.__saltThunder; w.world.player.hull = 0; return true; })()`);
    await sleep(1200);
    report.lose = await state();
    await screenshot(send, `${outdir}/play-lose.jpg`);
    await key(send, 'keyDown', 'Space', ' ');
    await key(send, 'keyUp', 'Space', ' ');
    await sleep(500);
    for (let i = 0; i < 10; i += 1) {
      await evalJs(send, `(() => { const w = window.__saltThunder; const e = w.world.enemies.find(x => !x.sunk && !x.boarded); if (!e) return false; w.world.aimWorld = { x: e.x, y: e.y }; return true; })()`);
      await send('Input.dispatchMouseEvent', { type: 'mousePressed', x: 640, y: 240, button: 'left', clickCount: 1 });
      await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: 640, y: 240, button: 'left', clickCount: 1 });
      await sleep(2000);
    }
    report.after20s = await state();
    await screenshot(send, `${outdir}/play-20s.jpg`);
    report.consoleErrors = client.consoleErrors;
    report.exceptions = client.exceptions;
    console.log(JSON.stringify(report, null, 2));
  } finally {
    client.chrome.kill('SIGKILL');
  }
}

const [,, mode, arg1, arg2, arg3] = process.argv;
if (mode === 'shot') {
  await shotMode(arg1, arg2, arg3 ?? '7', Number(process.env.GAME_PORT ?? '8091'));
} else if (mode === 'playtest') {
  await playtestMode(arg1, Number(process.env.GAME_PORT ?? '8091'));
} else {
  console.error('usage: node cdp.mjs shot <name> <out.jpg> [seed] | playtest <outdir>');
  process.exit(2);
}
