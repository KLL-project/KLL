import { readFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const email = process.env.KLL_ADMIN_EMAIL || 'admin@kllfm.com';
const password = process.env.KLL_ADMIN_PASSWORD;
if (!password) throw new Error('Set KLL_ADMIN_PASSWORD for the MySQL admin account.');
const api = process.env.KLL_API_ORIGIN || 'http://127.0.0.1:5000';
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const local = JSON.parse(await readFile(resolve(root, 'data/enquiries.json'), 'utf8'));
const loginResponse = await fetch(`${api}/api/v1/auth/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password }) });
if (!loginResponse.ok) throw new Error(`Admin login failed (${loginResponse.status}).`);
const { accessToken } = await loginResponse.json();
const headers = { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' };
const existingResponse = await fetch(`${api}/api/v1/enquiries`, { headers });
if (!existingResponse.ok) throw new Error(`Could not read MySQL enquiries (${existingResponse.status}).`);
const { enquiries } = await existingResponse.json();
const key = (item) => [item.name, item.phone, item.email, item.service, item.message].map((value) => String(value || '').trim().toLowerCase()).join('\u0000');
const saved = new Set(enquiries.map(key));
const statusMap = { New: 'NEW', Contacted: 'CONTACTED', 'Follow-up': 'FOLLOW_UP', 'In progress': 'IN_PROGRESS', Converted: 'CONVERTED', Closed: 'CLOSED' };
let imported = 0; let skipped = 0;
for (const item of local) {
  if (saved.has(key(item))) { skipped++; continue; }
  const response = await fetch(`${api}/api/v1/enquiries`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: item.name, phone: item.phone, email: item.email, service: item.service, message: item.message, source: 'local-json-migration' }) });
  const result = await response.json();
  if (!response.ok) throw new Error(`Could not import local enquiry ${item.id}: ${result.error || response.status}.`);
  const status = statusMap[item.status];
  if ((status && status !== 'NEW') || item.notes) {
    const updated = await fetch(`${api}/api/v1/enquiries/${result.id}`, { method: 'PATCH', headers, body: JSON.stringify({ ...(status ? { status } : {}), ...(item.notes ? { notes: item.notes } : {}) }) });
    if (!updated.ok) throw new Error(`Imported ${item.id}, but could not restore its status or notes.`);
  }
  saved.add(key(item)); imported++;
}
console.log(`Imported ${imported} local enquiries; skipped ${skipped} already present in MySQL.`);
