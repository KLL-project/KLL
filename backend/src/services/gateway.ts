import express from 'express';
import swaggerUi from 'swagger-ui-express';
import { makeApp, start } from '../shared/http';
const app = makeApp('api-gateway', async () => true);
const spec = { openapi: '3.0.3', info: { title: 'KLL Financial & Marketing Services API', version: '1.0.0' }, servers: [{ url: 'http://localhost:5000' }], components: { securitySchemes: { bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' } } }, paths: {
  '/api/v1/auth/login': { post: { summary: 'Admin login', responses: { '200': { description: 'Tokens and user' }, '401': { description: 'Invalid credentials' } } } },
  '/api/v1/enquiries': { post: { summary: 'Create an enquiry', responses: { '201': { description: 'Created' }, '400': { description: 'Invalid input' } } }, get: { security: [{ bearerAuth: [] }], summary: 'Search enquiries' } },
  '/api/v1/eligibility/check': { post: { summary: 'Estimate loan eligibility', responses: { '200': { description: 'Estimate with assumptions' } } } },
  '/api/v1/emi/calculate': { post: { summary: 'Calculate monthly EMI and totals' } },
  '/api/v1/faqs/page/{slug}': { get: { summary: 'Published page FAQs' } },
  '/api/v1/admin/faqs': { get: { security: [{ bearerAuth: [] }], summary: 'List all FAQs for content managers' } },
  '/api/v1/faqs': { post: { security: [{ bearerAuth: [] }], summary: 'Create FAQ' } },
  '/api/v1/faqs/{id}': { patch: { security: [{ bearerAuth: [] }], summary: 'Edit FAQ' }, delete: { security: [{ bearerAuth: [] }], summary: 'Delete one FAQ occurrence' } },
  '/api/v1/blogs': { get: { summary: 'Published blogs' }, post: { security: [{ bearerAuth: [] }], summary: 'Create a blog' } },
  '/api/v1/admin/blogs': { get: { security: [{ bearerAuth: [] }], summary: 'List drafts and published blogs for content managers' } },
  '/api/v1/blogs/{id}': { patch: { security: [{ bearerAuth: [] }], summary: 'Edit or publish a blog' }, delete: { security: [{ bearerAuth: [] }], summary: 'Delete a blog' } },
  '/api/v1/partners/banking': { get: { summary: 'Active banking partners' } },
  '/api/v1/partners/insurance': { get: { summary: 'Active insurance partners' } },
  '/api/v1/interest-rates': { get: { summary: 'Verified active rates only' } },
  '/api/v1/admin/partners/{kind}': { get: { security: [{ bearerAuth: [] }], summary: 'List all partners for content managers' } },
  '/api/v1/admin/interest-rates': { get: { security: [{ bearerAuth: [] }], summary: 'List rates for content managers' } },
  '/api/v1/admin/media': { get: { security: [{ bearerAuth: [] }], summary: 'List media for content managers' } },
  '/api/v1/media/customer-photo': { post: { summary: 'Submit a consented customer photo for moderation' } },
  '/api/v1/admin/pages': { get: { security: [{ bearerAuth: [] }], summary: 'List website CMS pages' } },
  '/api/v1/admin/services': { get: { security: [{ bearerAuth: [] }], summary: 'List all service CMS content' } },
  '/api/v1/admin/loans': { get: { security: [{ bearerAuth: [] }], summary: 'List all loan CMS content' } },
  '/api/v1/admin/roles': { get: { security: [{ bearerAuth: [] }], summary: 'List role permissions' } },
} };
app.get('/api/v1/health', async (_req, res) => {
  const services = Object.entries({ identity:5001,enquiry:5002,loan:5003,emi:5004,content:5005,faq:5006,feedback:5007,partners:5008,media:5009 });
  const result = await Promise.all(services.map(async ([name, port]) => { try { const r = await fetch(`http://127.0.0.1:${port}/health`, { signal: AbortSignal.timeout(1200) }); return { name, status: r.ok ? 'ok' : 'fail' }; } catch { return { name, status: 'down' }; } }));
  res.status(result.every((x) => x.status === 'ok') ? 200 : 503).json({ service: 'api-gateway', services: result });
});
app.use('/docs', swaggerUi.serve, swaggerUi.setup(spec));
app.get('/openapi.json', (_req, res) => res.json(spec));
const targets: Array<[string, number]> = [['/api/v1/auth',5001],['/api/v1/admin/users',5001],['/api/v1/admin/roles',5001],['/api/v1/admin/faqs',5006],['/api/v1/admin/blogs',5005],['/api/v1/admin/services',5005],['/api/v1/admin/pages',5005],['/api/v1/admin/loans',5003],['/api/v1/admin/partners',5008],['/api/v1/admin/interest-rates',5008],['/api/v1/admin/media',5009],['/api/v1/enquiries',5002],['/api/v1/eligibility',5003],['/api/v1/loans',5003],['/api/v1/emi',5004],['/api/v1/services',5005],['/api/v1/blogs',5005],['/api/v1/pages',5005],['/api/v1/faqs',5006],['/api/v1/feedback',5007],['/api/v1/testimonials',5007],['/api/v1/admin/feedback',5007],['/api/v1/admin/testimonials',5007],['/api/v1/partners',5008],['/api/v1/interest-rates',5008],['/api/v1/media',5009]];
for (const [prefix, port] of targets) app.use(prefix, async (req, res) => {
  try {
    const url = `http://127.0.0.1:${port}${req.originalUrl}`;
    const response = await fetch(url, { method: req.method, headers: { ...(req.headers.authorization ? { authorization: req.headers.authorization } : {}), ...(req.headers['content-type'] ? { 'content-type': req.headers['content-type'] } : {}) }, ...(req.method === 'GET' || req.method === 'HEAD' ? {} : { body: JSON.stringify(req.body ?? {}) }) });
    const type = response.headers.get('content-type'); if (type) res.setHeader('content-type', type); res.status(response.status);
    if (response.status === 204) return res.end();
    const body = await response.arrayBuffer(); res.send(Buffer.from(body));
  } catch { res.status(502).json({ error: 'Backend service unavailable.' }); }
});
start(app, 'PORT_GATEWAY', 5000);
