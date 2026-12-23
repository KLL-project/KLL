import dotenv from 'dotenv';
import mysql from 'mysql2/promise';
import { fileURLToPath } from 'node:url';
dotenv.config({ path: fileURLToPath(new URL('../.env', import.meta.url)) });

const targets = [
  ['identity','KLL_IDENTITY_DB_DATABASE_URL'],['enquiry','KLL_ENQUIRY_DB_DATABASE_URL'],
  ['loan','KLL_LOAN_DB_DATABASE_URL'],['calculator','KLL_CALCULATOR_DB_DATABASE_URL'],
  ['content','KLL_CONTENT_DB_DATABASE_URL'],['faq','KLL_FAQ_DB_DATABASE_URL'],
  ['feedback','KLL_FEEDBACK_DB_DATABASE_URL'],['partner','KLL_PARTNER_DB_DATABASE_URL'],
  ['media','KLL_MEDIA_DB_DATABASE_URL'],
];
let failed = 0;
for (const [service, key] of targets) {
  const raw = process.env[key];
  if (!raw) { console.log(`${service}: FAIL (missing environment variable ${key})`); failed++; continue; }
  const url = new URL(raw);
  const connection = await mysql.createConnection({
    host: url.hostname, port: Number(url.port || 3306),
    user: decodeURIComponent(url.username), password: decodeURIComponent(url.password),
    database: decodeURIComponent(url.pathname.slice(1)), connectTimeout: 5000,
    allowPublicKeyRetrieval: true,
  }).catch((error) => { console.log(`${service}: FAIL (${error.code || error.name})`); failed++; return null; });
  if (!connection) continue;
  try {
    const [[row]] = await connection.query('SELECT 1 AS ok, DATABASE() AS schemaName');
    console.log(`${service}: ${row.ok === 1 ? 'PASS' : 'FAIL'} (schema ${row.schemaName}, SELECT 1)`);
    if (service === 'partner') {
      for (const table of ['Partner', 'InterestRate']) {
        const [columns] = await connection.query(`SHOW COLUMNS FROM \`${table}\``);
        console.log(`partner schema ${table} columns: ${columns.map((column) => column.Field).join(', ')}`);
      }
    }
    if (service === 'media') {
      const [columns] = await connection.query('SHOW COLUMNS FROM `MediaFile`');
      console.log(`media schema MediaFile columns: ${columns.map((column) => column.Field).join(', ')}`);
    }
    if (service === 'identity') {
      const [roles] = await connection.query('SELECT id,name FROM `Role` ORDER BY name');
      const [[counts]] = await connection.query('SELECT (SELECT COUNT(*) FROM `Role`) AS roles, (SELECT COUNT(*) FROM `Permission`) AS permissions, (SELECT COUNT(*) FROM `RolePermission`) AS rolePermissions');
      console.log(`identity authorization records: ${counts.roles} roles, ${counts.permissions} permissions, ${counts.rolePermissions} role-permission assignments`);
      for (const role of roles) console.log(`identity role: ${role.name} (${role.id})`);
    }
    if (service === 'content' || service === 'feedback' || service === 'partner') {
      const tables = service === 'content' ? ['BlogImage'] : service === 'feedback' ? ['CustomerFeedback','Testimonial'] : ['Partner'];
      for (const table of tables) {
        const [columns] = await connection.query(`SHOW COLUMNS FROM \`${table}\``);
        console.log(`${service} reference table ${table} columns: ${columns.map((column) => column.Field).join(', ')}`);
      }
    }
    if (row.ok !== 1) failed++;
  } catch (error) { console.log(`${service}: FAIL (${error.code || error.name})`); failed++; }
  finally { await connection.end(); }
}
process.exitCode = failed ? 1 : 0;
