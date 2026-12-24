// Serves game/ and drives a headless Chrome over its debugging port, for screenshots and play tests.
import { spawn } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const chrome = process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
// Each run takes its own port, so several can work at once.
export const port = 8200 + (process.pid % 700);
export const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const server = spawn(process.execPath, [new URL('../serve.ts', import.meta.url).pathname, '--port', String(port)], { stdio: 'ignore' });
const profile = mkdtempSync(join(tmpdir(), 'ebb-shots-'));
const browser = spawn(chrome, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`, '--no-first-run', '--hide-scrollbars', '--window-size=1280,800', '--use-angle=metal', 'about:blank'], { stdio: 'ignore' });

export async function connect() {
  let active;
  for (let i = 0; i < 100 && !active; i += 1) {
    await wait(100);
    try { active = readFileSync(join(profile, 'DevToolsActivePort'), 'utf8').split('\n')[0]; } catch { /* not up yet */ }
  }
  const pages = await (await fetch(`http://127.0.0.1:${active}/json`)).json();
  const socket = new WebSocket(pages.find((p) => p.type === 'page').webSocketDebuggerUrl);
  await new Promise((r) => { socket.onopen = r; });
  let id = 0;
  const waiting = new Map();
  socket.onmessage = ({ data }) => {
    const m = JSON.parse(data);
    if (m.id) waiting.get(m.id)?.(m.result ?? m);
    else if (m.method === 'Runtime.consoleAPICalled' && ['error', 'warning'].includes(m.params.type)) console.log('console:', m.params.args.map((a) => a.description ?? a.value).join(' ').slice(0, 900));
    else if (m.method === 'Runtime.exceptionThrown') console.log('exception:', m.params.exceptionDetails.exception?.description?.slice(0, 900));
    else if (m.method === 'Log.entryAdded') console.log('log:', m.params.entry.text.slice(0, 300));
  };
  return (method, params = {}) => new Promise((resolve) => {
    id += 1;
    waiting.set(id, resolve);
    socket.send(JSON.stringify({ id, method, params }));
  });
}

export async function close() {
  browser.kill();
  server.kill();
  await wait(300);
  rmSync(profile, { recursive: true, force: true, maxRetries: 5 });
}
