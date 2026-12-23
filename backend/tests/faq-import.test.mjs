import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const result = JSON.parse(await readFile(new URL('../data/imports/faqs.json', import.meta.url), 'utf8'));
const report = JSON.parse(await readFile(new URL('../data/imports/faq-import-report.json', import.meta.url), 'utf8'));
assert.equal(result.items.length, 91, 'all detected FAQ entries must be retained');
assert.equal(report.detectedQuestions, result.items.length);
assert.equal(report.importedRecords, result.items.length);
assert.deepEqual(report.failedImports, []);
assert.equal(report.duplicateQuestions.length, 5, 'source duplicates must be reported, not silently removed');
assert.ok(result.items.every((item) => item.question.endsWith('?') && item.answer.length > 0));
assert.ok(result.items.some((item) => item.categorySlug === 'under-construction-property'));
assert.ok(result.items.some((item) => item.categorySlug === 'open-plot-mortgage'));
console.log(`FAQ import checks passed: ${result.items.length} entries, ${report.duplicateQuestions.length} retained duplicates flagged.`);
