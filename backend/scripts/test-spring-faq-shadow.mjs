import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import dotenv from 'dotenv';
import { fileURLToPath } from 'node:url';

dotenv.config({ path: fileURLToPath(new URL('../.env', import.meta.url)) });
const javaGateway = 'http://127.0.0.1:5100';
const nodeFaq = 'http://127.0.0.1:5006';
const login = await fetch('http://127.0.0.1:5001/api/v1/auth/login', {
  method: 'POST', headers: { 'content-type': 'application/json' },
  body: JSON.stringify({ email: process.env.KLL_ADMIN_EMAIL, password: process.env.KLL_ADMIN_PASSWORD }),
});
assert.equal(login.status, 200, 'Node identity reference login must succeed');
const { accessToken } = await login.json();
assert.ok(accessToken);
const encode = (value) => Buffer.from(JSON.stringify(value)).toString('base64url');
const unsigned = `${encode({ alg: 'HS256', typ: 'JWT' })}.${encode({ sub: 'role-check', roles: ['ENQUIRY_MANAGER'], iat: Math.floor(Date.now() / 1000), exp: Math.floor(Date.now() / 1000) + 120 })}`;
const enquiryToken = `${unsigned}.${createHmac('sha256', process.env.JWT_ACCESS_SECRET).update(unsigned).digest('base64url')}`;

const [javaPublicResponse, nodePublicResponse, anonymousAdminResponse, wrongRoleResponse, adminResponse] = await Promise.all([
  fetch(`${javaGateway}/api/v1/faqs`), fetch(`${nodeFaq}/api/v1/faqs`),
  fetch(`${javaGateway}/api/v1/admin/faqs`),
  fetch(`${javaGateway}/api/v1/admin/faqs`, { headers: { authorization: `Bearer ${enquiryToken}` } }),
  fetch(`${javaGateway}/api/v1/admin/faqs`, { headers: { authorization: `Bearer ${accessToken}` } }),
]);
assert.equal(javaPublicResponse.status, 200);
assert.equal(nodePublicResponse.status, 200);
assert.equal(anonymousAdminResponse.status, 401);
assert.equal(wrongRoleResponse.status, 403);
assert.equal(adminResponse.status, 200);
const javaPublic = (await javaPublicResponse.json()).faqs;
const nodePublic = (await nodePublicResponse.json()).faqs;
const admin = await adminResponse.json();
assert.deepEqual(javaPublic.map((x) => x.id), nodePublic.map((x) => x.id), 'Java gateway must preserve FAQ ID ordering');
assert.equal(javaPublic.length, 91);
assert.equal(new Set(javaPublic.map((x) => x.categorySlug)).size, 18);
assert.equal(admin.faqs.length, 91);

const category = javaPublic[0];
const marker = `Spring shadow CRUD check ${Date.now()}`;
const create = await fetch(`${javaGateway}/api/v1/faqs`, {
  method: 'POST', headers: { authorization: `Bearer ${accessToken}`, 'content-type': 'application/json' },
  body: JSON.stringify({ categorySlug: category.categorySlug, categoryName: category.categoryName, question: marker, answer: 'Temporary integration test record.', published: false, sortOrder: 999999 }),
});
assert.equal(create.status, 201, `Create FAQ returned ${create.status}`);
const created = (await create.json()).faq;
assert.equal(created.published, false);
try {
  let check = await fetch(`${javaGateway}/api/v1/faqs`);
  assert.equal((await check.json()).faqs.some((x) => x.id === created.id), false, 'Draft FAQ must stay private');
  const update = await fetch(`${javaGateway}/api/v1/faqs/${created.id}`, {
    method: 'PATCH', headers: { authorization: `Bearer ${accessToken}`, 'content-type': 'application/json' },
    body: JSON.stringify({ published: true, sortOrder: 999998 }),
  });
  assert.equal(update.status, 200);
  check = await fetch(`${javaGateway}/api/v1/faqs`);
  assert.equal((await check.json()).faqs.some((x) => x.id === created.id), true, 'Published FAQ must be public');
  const remove = await fetch(`${javaGateway}/api/v1/faqs/${created.id}`, { method: 'DELETE', headers: { authorization: `Bearer ${accessToken}` } });
  assert.equal(remove.status, 204);
} finally {
  await fetch(`${javaGateway}/api/v1/faqs/${created.id}`, { method: 'DELETE', headers: { authorization: `Bearer ${accessToken}` } });
}

console.log('PASS: Java FAQ shadow parity (91 IDs, order, 18 categories)');
console.log('PASS: FAQ admin authorization (anonymous 401, valid wrong role 403, signed admin token 200)');
console.log('PASS: MySQL FAQ create, draft filtering, publish, and delete');
