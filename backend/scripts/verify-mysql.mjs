import dotenv from 'dotenv';
import mysql from 'mysql2/promise';
import { resolve } from 'node:path';
dotenv.config({ path: resolve('backend/.env') });
const schemas = ['kll_identity_db','kll_enquiry_db','kll_loan_db','kll_calculator_db','kll_content_db','kll_faq_db','kll_feedback_db','kll_partner_db','kll_media_db'];
for (const [label, user, password] of [['runtime',process.env.MYSQL_APP_USER,process.env.MYSQL_APP_PASSWORD],['migration',process.env.MYSQL_MIGRATION_USER,process.env.MYSQL_MIGRATION_PASSWORD]]) {
  if (!user || !password) throw new Error(`${label} database account is missing from backend/.env`);
  for (const database of schemas) { const connection = await mysql.createConnection({ host: process.env.MYSQL_HOST, port: Number(process.env.MYSQL_PORT), user, password, database, allowPublicKeyRetrieval: true }); await connection.query('SELECT 1'); await connection.end(); }
}
console.log(JSON.stringify({ mysqlAccountConnectionsVerified: 18, databases: schemas.length, runtimeAndMigrationAccounts: true }));
