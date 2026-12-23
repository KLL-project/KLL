import 'dotenv/config';
import mysql from 'mysql2/promise';
import { randomBytes } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const backendDir = resolve(dirname(fileURLToPath(import.meta.url)), '..');

const adminUser = process.env.KLL_DB_ADMIN_USER;
const adminPassword = process.env.KLL_DB_ADMIN_PASSWORD;
if (!adminUser || !adminPassword) throw new Error('Set KLL_DB_ADMIN_USER and KLL_DB_ADMIN_PASSWORD in the local process environment first.');
const host = process.env.MYSQL_HOST || '127.0.0.1';
const port = Number(process.env.MYSQL_PORT || 3306);
const accountHost = process.env.MYSQL_ACCOUNT_HOST || '127.0.0.1';
const appUser = process.env.MYSQL_APP_USER || 'kll_app';
const appPassword = process.env.MYSQL_APP_PASSWORD || randomBytes(36).toString('base64url');
const migrationUser = process.env.MYSQL_MIGRATION_USER || 'kll_migrator';
const migrationPassword = process.env.MYSQL_MIGRATION_PASSWORD || randomBytes(36).toString('base64url');
const schemas = ['kll_identity_db','kll_enquiry_db','kll_loan_db','kll_calculator_db','kll_content_db','kll_faq_db','kll_feedback_db','kll_partner_db','kll_media_db'];
const connection = await mysql.createConnection({ host, port, user: adminUser, password: adminPassword, multipleStatements: false, allowPublicKeyRetrieval: true });
const quote = (value) => `'${String(value).replaceAll('\\', '\\\\').replaceAll("'", "\\'")}'`;
try {
  const [[version]] = await connection.query('SELECT VERSION() AS version');
  if (!String(version.version).startsWith('8.')) throw new Error(`MySQL 8 is required; server reported ${version.version}`);
  for (const schema of schemas) await connection.query(`CREATE DATABASE IF NOT EXISTS \`${schema}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci`);
  await connection.query(`CREATE USER IF NOT EXISTS ${quote(appUser)}@${quote(accountHost)} IDENTIFIED BY ${quote(appPassword)}`);
  await connection.query(`ALTER USER ${quote(appUser)}@${quote(accountHost)} IDENTIFIED BY ${quote(appPassword)}`);
  await connection.query(`CREATE USER IF NOT EXISTS ${quote(migrationUser)}@${quote(accountHost)} IDENTIFIED BY ${quote(migrationPassword)}`);
  await connection.query(`ALTER USER ${quote(migrationUser)}@${quote(accountHost)} IDENTIFIED BY ${quote(migrationPassword)}`);
  for (const schema of schemas) {
    await connection.query(`GRANT SELECT, INSERT, UPDATE, DELETE ON \`${schema}\`.* TO ${quote(appUser)}@${quote(accountHost)}`);
    await connection.query(`GRANT ALL PRIVILEGES ON \`${schema}\`.* TO ${quote(migrationUser)}@${quote(accountHost)}`);
  }
  await connection.query('FLUSH PRIVILEGES');
  const databaseUrl = (database) => `mysql://${encodeURIComponent(appUser)}:${encodeURIComponent(appPassword)}@${host}:${port}/${database}`;
  const envPath = resolve(backendDir, '.env');
  let envText = '';
  try { envText = await readFile(envPath, 'utf8'); } catch { envText = ''; }
  const values = { NODE_ENV: 'development', JWT_ACCESS_SECRET: randomBytes(48).toString('base64url'), JWT_REFRESH_SECRET: randomBytes(48).toString('base64url'), MYSQL_HOST: host, MYSQL_PORT: String(port), MYSQL_ACCOUNT_HOST: accountHost, MYSQL_APP_USER: appUser, MYSQL_APP_PASSWORD: appPassword, MYSQL_MIGRATION_USER: migrationUser, MYSQL_MIGRATION_PASSWORD: migrationPassword, KLL_DB_ADMIN_USER: migrationUser, KLL_DB_ADMIN_PASSWORD: migrationPassword, PUBLIC_ORIGIN: 'http://localhost:5500', ...Object.fromEntries(schemas.map((schema) => [`${schema.toUpperCase()}_DATABASE_URL`, databaseUrl(schema)])) };
  for (const [key, value] of Object.entries(values)) {
    const line = `${key}=${value}`;
    const matcher = new RegExp(`^${key}=.*$`, 'm');
    envText = matcher.test(envText) ? envText.replace(matcher, () => line) : `${envText}${envText && !envText.endsWith('\n') ? '\n' : ''}${line}\n`;
  }
  await writeFile(envPath, envText, { mode: 0o600 });
  for (const [user, password] of [[appUser, appPassword], [migrationUser, migrationPassword]]) {
    const verify = await mysql.createConnection({ host, port, user, password, database: 'kll_identity_db', allowPublicKeyRetrieval: true }); await verify.query('SELECT 1'); await verify.end();
  }
  console.log(JSON.stringify({ mysql: version.version, connectedDatabase: 'kll_identity_db', schemasProvisioned: schemas.length, runtimeAccountVerified: true, migrationAccountVerified: true }));
} finally { await connection.end(); }
