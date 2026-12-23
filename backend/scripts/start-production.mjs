import dotenv from 'dotenv';
import mysql from 'mysql2/promise';
import { spawn } from 'node:child_process';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const envPath = resolve(root, 'backend/.env');
const loaded = dotenv.config({ path: envPath });
if (loaded.error) throw new Error('backend/.env is required. Copy backend/.env.example and configure production values outside source control.');
if (!process.env.KLL_MEDIA_STORAGE_DIR && process.env.NODE_ENV !== 'production') {
  process.env.KLL_MEDIA_STORAGE_DIR = resolve(root, 'backend', 'uploads');
}

const databaseKeys = [
  ['identity', 'KLL_IDENTITY_DB_DATABASE_URL'], ['enquiry', 'KLL_ENQUIRY_DB_DATABASE_URL'],
  ['loan', 'KLL_LOAN_DB_DATABASE_URL'], ['calculator', 'KLL_CALCULATOR_DB_DATABASE_URL'],
  ['content', 'KLL_CONTENT_DB_DATABASE_URL'], ['faq', 'KLL_FAQ_DB_DATABASE_URL'],
  ['feedback', 'KLL_FEEDBACK_DB_DATABASE_URL'], ['partner', 'KLL_PARTNER_DB_DATABASE_URL'],
  ['media', 'KLL_MEDIA_DB_DATABASE_URL'],
];
const missing = ['JWT_ACCESS_SECRET', 'JWT_REFRESH_SECRET', 'PUBLIC_ORIGIN', 'KLL_MEDIA_STORAGE_DIR', ...databaseKeys.map(([, key]) => key)]
  .filter((key) => !process.env[key]?.trim());
if (missing.length) throw new Error(`Missing required environment settings: ${missing.join(', ')}`);

if (process.env.NODE_ENV === 'production') {
  const access = process.env.JWT_ACCESS_SECRET;
  const refresh = process.env.JWT_REFRESH_SECRET;
  if (access.length < 32 || refresh.length < 32 || access === refresh || /generated-during|local-value|placeholder/i.test(`${access} ${refresh}`)) {
    throw new Error('Production JWT secrets must be distinct, unique values of at least 32 characters.');
  }
  const origins = process.env.PUBLIC_ORIGIN.split(',').map((value) => value.trim()).filter(Boolean);
  if (!origins.length || origins.some((origin) => new URL(origin).protocol !== 'https:')) {
    throw new Error('Production PUBLIC_ORIGIN must contain HTTPS origins only.');
  }
}

for (const [service, key] of databaseKeys) {
  let connection;
  try {
    const url = new URL(process.env[key]);
    if (!['mysql:', 'mariadb:'].includes(url.protocol) || !url.hostname || !url.pathname.slice(1)) throw new Error('invalid database URL');
    connection = await mysql.createConnection({
      host: url.hostname, port: Number(url.port || 3306),
      user: decodeURIComponent(url.username), password: decodeURIComponent(url.password),
      database: decodeURIComponent(url.pathname.slice(1)), connectTimeout: 5000,
      allowPublicKeyRetrieval: true,
    });
    await connection.query('SELECT 1');
    console.log(`${service}: database check passed`);
  } catch (error) {
    throw new Error(`${service}: database check failed (${error.code || error.name}); service startup stopped.`);
  } finally {
    await connection?.end().catch(() => {});
  }
}

if (process.argv.includes('--check-only')) {
  console.log('Deployment configuration checks passed; services were not started.');
  process.exit(0);
}

const supervisor = spawn(process.execPath, [resolve(root, 'backend/scripts/supervisor.mjs')], {
  cwd: root, env: process.env, stdio: 'inherit', windowsHide: true,
});
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => supervisor.kill(signal));
supervisor.on('exit', (code, signal) => {
  if (signal) process.kill(process.pid, signal);
  else process.exit(code ?? 1);
});
