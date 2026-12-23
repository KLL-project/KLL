import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';
const schemas = ['kll_identity_db','kll_enquiry_db','kll_loan_db','kll_calculator_db','kll_content_db','kll_faq_db','kll_feedback_db','kll_partner_db','kll_media_db'];
const cli = resolve('node_modules/prisma/build/index.js');
for (const name of schemas) {
  const env = { ...process.env, DATABASE_URL: process.env.DATABASE_URL || 'mysql://build:build@127.0.0.1:3306/build' };
  const result = spawnSync(process.execPath, [cli, 'generate', '--schema', `prisma/services/${name}.prisma`], { encoding: 'utf8', env });
  if (result.status !== 0) throw new Error(`${name} Prisma client generation failed:\n${result.stderr || result.stdout}`);
  console.log(`${name}: client generated.`);
}
