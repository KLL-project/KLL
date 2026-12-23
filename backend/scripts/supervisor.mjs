import dotenv from 'dotenv';
import { spawn } from 'node:child_process';
import { createWriteStream } from 'node:fs';
import { mkdir, readFile, writeFile, rm } from 'node:fs/promises';
import { resolve } from 'node:path';
dotenv.config({ path: resolve('backend/.env') });
const runDir = resolve('backend/run'); const logDir = resolve('backend/logs');
await mkdir(runDir, { recursive: true }); await mkdir(logDir, { recursive: true });
const names = ['gateway','identity','enquiry','loan','emi','content','faq','feedback','partners','media'];
const children = new Map(); let stopping = false; let generation = 0;
await writeFile(resolve(runDir, 'supervisor.pid'), String(process.pid));
function launch(name, epoch = generation) {
  if (stopping || epoch !== generation) return;
  const out = createWriteStream(resolve(logDir, `${name}.log`), { flags: 'a' });
  const child = spawn(process.execPath, [resolve('backend/dist/services', `${name}.js`)], { cwd: process.cwd(), env: process.env, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
  child.stdout.pipe(out); child.stderr.pipe(out);
  children.set(name, child);
  child.on('exit', (code) => {
    out.end(); if (children.get(name) !== child) return; children.delete(name);
    if (!stopping && epoch === generation) { const delay = code === 0 ? 1000 : 2000; setTimeout(() => launch(name, epoch), delay).unref(); }
  });
}
function stopChild(name) { const child = children.get(name); if (!child) return; children.delete(name); try { child.kill(); } catch {} }
for (const name of names) launch(name);
const poll = setInterval(async () => {
  try {
    const file = resolve(runDir, 'control.json'); const control = JSON.parse(await readFile(file, 'utf8'));
    await rm(file, { force: true });
    if (control.action === 'restart' && names.includes(control.service)) { const name = control.service; stopChild(name); await new Promise((r) => setTimeout(r, 300)); launch(name); }
    if (control.action === 'stop') { stopping = true; clearInterval(poll); for (const name of names) stopChild(name); await new Promise((r) => setTimeout(r, 1200)); await rm(resolve(runDir, 'supervisor.pid'), { force: true }); process.exit(0); }
  } catch (error) { if (error.code !== 'ENOENT') console.error('Supervisor control error:', error.message); }
}, 500).unref();
process.on('SIGINT', async () => { stopping = true; for (const name of names) stopChild(name); await rm(resolve(runDir, 'supervisor.pid'), { force: true }); process.exit(0); });
process.on('SIGTERM', async () => { stopping = true; for (const name of names) stopChild(name); await rm(resolve(runDir, 'supervisor.pid'), { force: true }); process.exit(0); });
console.log(`Supervising ${names.length} native Node services.`);
