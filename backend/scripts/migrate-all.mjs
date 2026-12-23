import 'dotenv/config';
import { spawnSync } from 'node:child_process';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
const schemas = ['kll_identity_db','kll_enquiry_db','kll_loan_db','kll_calculator_db','kll_content_db','kll_faq_db','kll_feedback_db','kll_partner_db','kll_media_db'];
const cli = resolve('node_modules/prisma/build/index.js');
const migrations = [];
const migrationUser = process.env.MYSQL_MIGRATION_USER;
const migrationPassword = process.env.MYSQL_MIGRATION_PASSWORD;
const host = process.env.MYSQL_HOST || '127.0.0.1'; const port = process.env.MYSQL_PORT || '3306';
if (!migrationUser || !migrationPassword) throw new Error('KLL migration account is not configured; run db:provision.');
for (const name of schemas) {
  const schema = `prisma/services/${name}.prisma`;
  const variable = `${name.toUpperCase()}_DATABASE_URL`;
  if (!process.env[variable]) throw new Error(`Missing ${variable}; run db:provision first.`);
  const folder = `prisma/services/${name.replaceAll('_db','')}`;
  const migrationDir = resolve(folder, 'migrations/20261221000000_init');
  await mkdir(migrationDir, { recursive: true });
  const databaseEnv = { ...process.env, DATABASE_URL: `mysql://${encodeURIComponent(migrationUser)}:${encodeURIComponent(migrationPassword)}@${host}:${port}/${name}` };
  const diff = spawnSync(process.execPath, [cli, 'migrate', 'diff', '--from-empty', '--to-schema-datamodel', schema, '--script'], { encoding: 'utf8', env: databaseEnv });
  if (diff.status !== 0) throw new Error(`Could not create ${name} migration: ${diff.stderr || diff.stdout}`);
  await writeFile(resolve(migrationDir, 'migration.sql'), diff.stdout);
  const lockPath = resolve(folder, 'migrations/migration_lock.toml');
  await writeFile(lockPath, 'provider = "mysql"\n');
  const deployedSchema = `${folder}/schema.prisma`;
  await writeFile(resolve(deployedSchema), (await readFile(resolve(schema), 'utf8')).replace('output   = "../../generated/', 'output   = "../../../generated/'));
  migrations.push({ name, schema: deployedSchema, databaseEnv });
}
for (const migration of migrations) {
  const deploy = spawnSync(process.execPath, [cli, 'migrate', 'deploy', '--schema', migration.schema], { encoding: 'utf8', env: migration.databaseEnv });
  if (deploy.status !== 0) throw new Error(`Migration failed for ${migration.name}: ${deploy.stderr || deploy.stdout}`);
  console.log(`${migration.name}: ${deploy.stdout.trim().split(/\r?\n/).at(-1)}`);
}
