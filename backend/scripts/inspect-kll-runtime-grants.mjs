import dotenv from 'dotenv';
import mysql from 'mysql2/promise';
import { fileURLToPath } from 'node:url';

dotenv.config({ path: fileURLToPath(new URL('../.env', import.meta.url)) });
const databases = [
  ['identity', 'KLL_IDENTITY_DB_DATABASE_URL'], ['enquiry', 'KLL_ENQUIRY_DB_DATABASE_URL'],
  ['loan', 'KLL_LOAN_DB_DATABASE_URL'], ['calculator', 'KLL_CALCULATOR_DB_DATABASE_URL'],
  ['content', 'KLL_CONTENT_DB_DATABASE_URL'], ['faq', 'KLL_FAQ_DB_DATABASE_URL'],
  ['feedback', 'KLL_FEEDBACK_DB_DATABASE_URL'], ['partner', 'KLL_PARTNER_DB_DATABASE_URL'],
  ['media', 'KLL_MEDIA_DB_DATABASE_URL'],
];
const accountIds = new Set();
for (const [service, variable] of databases) {
  const raw = process.env[variable];
  if (!raw) throw new Error(`${variable} is missing.`);
  const url = new URL(raw);
  const connection = await mysql.createConnection({ host: url.hostname, port: Number(url.port || 3306), user: decodeURIComponent(url.username), password: decodeURIComponent(url.password), database: decodeURIComponent(url.pathname.slice(1)), connectTimeout: 5000 });
  try {
    const [[identity]] = await connection.query('SELECT CURRENT_USER() AS account, DATABASE() AS databaseName');
    accountIds.add(identity.account);
    const [rows] = await connection.query('SHOW GRANTS');
    const grants = rows.map((row) => Object.values(row)[0]).map((grant) => {
      const match = grant.match(/^GRANT\s+(.+?)\s+ON\s+(.+?)\s+TO\s+/i);
      return match ? { privileges: match[1], scope: match[2], grantOption: /WITH GRANT OPTION/i.test(grant) } : { statementType: 'unparsed' };
    });
    console.log(JSON.stringify({ service, database: identity.databaseName, grants }));
  } finally { await connection.end(); }
}
console.log(JSON.stringify({ distinctRuntimeAccountCount: accountIds.size, credentialsPrinted: false }));
