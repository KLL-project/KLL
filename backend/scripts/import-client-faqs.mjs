import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const sourcePath = resolve(root, '../frontend/references/briefs/FAQ.extracted.txt');
const outputPath = resolve(root, 'data/imports/faqs.json');
const reportPath = resolve(root, 'data/imports/faq-import-report.json');
const categoryFor = (heading) => {
  const h = heading.toLowerCase();
  if (h.includes('under construction')) return ['under-construction-property', 'Loan Against Under Construction Property'];
  if (h.includes('purchase')) return ['home-purchase-loans', 'Home Purchase Loans'];
  if (h.includes('construction')) return ['construction-loans', 'Construction Loans'];
  if (h.includes('topup') || h.includes('top-up')) return ['top-up-loans', 'Top-up Loans'];
  if (h.includes('balance')) return ['balance-transfer', 'Home Loan Balance Transfer'];
  if (h.includes('residential')) return ['residential-mortgage', 'Residential Mortgage'];
  if (h.includes('comertial') || h.includes('commercial')) return ['commercial-mortgage', 'Commercial Mortgage'];
  if (h.includes('open plot')) return ['open-plot-mortgage', 'Open Plot Mortgage Loans'];
  if (h.includes('mortgage')) return ['mortgage-loans', 'Mortgage Loans'];
  if (h.includes('ca loans')) return ['ca-loans', 'CA Loans'];
  if (h.includes('doctor')) return ['doctor-loans', 'Doctor Loans'];
  if (h.includes('profes') || h.includes('prefosan')) return ['professional-loans', 'Professional Loans'];
  if (h.includes('business')) return ['business-loans', 'Business Loans'];
  if (h.includes('personal')) return ['personal-loans', 'Personal Loans'];
  if (h.includes('property')) return ['property-management', 'Property Management'];
  if (h.includes('resource')) return ['resources', 'Resources'];
  if (h.includes('insurance')) return ['insurance', 'Insurance'];
  if (h.includes('home loan')) return ['home-loans', 'Home Loans'];
  return ['unmapped', 'Unmapped'];
};
const text = await readFile(sourcePath, 'utf8');
const paragraphs = text.split(/\r\n|\r|\n/).map((x) => x.trim()).filter(Boolean);
const headingPattern = /^[A-Z0-9][A-Z0-9\s–—+&().:/-]{3,}$/u;
const items = [];
let heading = '';
let category = categoryFor('');
let current = null;
function flush() {
  if (!current) return;
  current.answer = current.answerParts.join('\n\n').trim();
  delete current.answerParts;
  items.push(current);
  current = null;
}
for (const paragraph of paragraphs) {
  if (/^LOANS-MORTGAGE LOANS - Loan Against Under Construction Property\.?$/i.test(paragraph)) {
    flush();
    heading = paragraph;
    category = categoryFor(heading);
    continue;
  }
  if (headingPattern.test(paragraph)) {
    flush();
    heading = paragraph;
    category = categoryFor(heading);
    continue;
  }
  if (paragraph.endsWith('?')) {
    flush();
    current = { sourceHeading: heading, categorySlug: category[0], categoryName: category[1], question: paragraph, answerParts: [] };
  } else if (current) current.answerParts.push(paragraph);
}
flush();
const seen = new Map();
const duplicates = [];
const failed = [];
for (const item of items) {
  const key = item.question.toLocaleLowerCase().replace(/\s+/g, ' ').trim();
  if (seen.has(key)) duplicates.push({ question: item.question, firstIndex: seen.get(key), duplicateIndex: items.indexOf(item), categorySlug: item.categorySlug });
  else seen.set(key, items.indexOf(item));
  if (!item.answer) failed.push({ question: item.question, reason: 'No answer paragraphs detected.' });
  if (item.categorySlug === 'unmapped') failed.push({ question: item.question, reason: `Unmapped heading: ${item.sourceHeading}` });
}
const result = { source: 'frontend/references/briefs/FAQ.doc', extractedSource: 'frontend/references/briefs/FAQ.extracted.txt', detected: items.length, items };
const report = { sourcePages: 17, detectedQuestions: items.length, importedRecords: items.length, failedImports: failed, duplicateQuestions: duplicates, categoryAssignments: Object.fromEntries([...new Set(items.map((x) => x.categoryName))].map((name) => [name, items.filter((x) => x.categoryName === name).length])), note: 'Duplicates are retained for admin review; no source wording is deduplicated.' };
await mkdir(dirname(outputPath), { recursive: true });
await writeFile(outputPath, `${JSON.stringify(result, null, 2)}\n`);
await writeFile(reportPath, `${JSON.stringify(report, null, 2)}\n`);
console.log(JSON.stringify({ detected: items.length, importedRecords: items.length, failed: failed.length, duplicates: duplicates.length, outputPath, reportPath }));
