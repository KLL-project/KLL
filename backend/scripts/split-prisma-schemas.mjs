import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const source = await readFile(resolve(root, 'prisma/schema.prisma'), 'utf8');
const modelBlocks = [...source.matchAll(/model\s+(\w+)\s*\{[\s\S]*?^\}/gm)].map((match) => ({ name: match[1], block: match[0] }));
const schemas = ['kll_identity_db','kll_enquiry_db','kll_loan_db','kll_calculator_db','kll_content_db','kll_faq_db','kll_feedback_db','kll_partner_db','kll_media_db'];
const dir = resolve(root, 'prisma/services'); await mkdir(dir, { recursive: true });
for (const schema of schemas) {
  const models = modelBlocks.filter(({ block }) => block.includes(`@@schema("${schema}")`)).map(({ block }) => block.replace(/^\s*@@schema\("[^"]+"\)\s*$/m, ''));
  if (!models.length) throw new Error(`No models found for ${schema}`);
  const sourceName = schema.toUpperCase().replaceAll(/[^A-Z0-9]/g, '_') + '_DATABASE_URL';
  const generated = `generator client {\n  provider = "prisma-client-js"\n  output   = "../../generated/${schema}"\n}\n\ndatasource db {\n  provider = "mysql"\n}\n\n${models.join('\n\n')}\n`;
  await writeFile(resolve(dir, `${schema}.prisma`), generated);
}
console.log(`Generated ${schemas.length} service-owned Prisma schemas.`);
