import { z } from 'zod';
import type { Prisma } from '../../generated/kll_content_db';
import { makeApp, requireAdmin, requireRole, start } from '../shared/http';
import { contentDb as prisma } from '../shared/prisma';
const app = makeApp('content', () => prisma.$queryRaw`SELECT 1`);
app.get('/api/v1/services', async (_req, res) => res.json({ services: await prisma.serviceItem.findMany({ where: { active: true }, orderBy: { sortOrder: 'asc' } }) }));
app.get('/api/v1/admin/services', requireAdmin, requireRole('CONTENT_MANAGER'), async (_req, res) => res.json({ services: await prisma.serviceItem.findMany({ orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }] }) }));
app.post('/api/v1/services', requireAdmin, requireRole('CONTENT_MANAGER'), async (req, res) => {
  const parsed = z.object({ slug: z.string().regex(/^[a-z0-9-]+$/), name: z.string().min(2).max(160), blurb: z.string().max(500), sortOrder: z.number().int().default(0) }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid service.' });
  res.status(201).json({ service: await prisma.serviceItem.create({ data: parsed.data }) });
});
app.patch('/api/v1/services/:id', requireAdmin, requireRole('CONTENT_MANAGER'), async (req, res) => {
  const parsed = z.object({ name: z.string().min(2).max(160).optional(), blurb: z.string().max(500).optional(), active: z.boolean().optional(), sortOrder: z.number().int().optional() }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid service update.' });
  try { res.json({ service: await prisma.serviceItem.update({ where: { id: String(req.params.id) }, data: parsed.data }) }); } catch { res.status(404).json({ error: 'Service not found.' }); }
});
app.delete('/api/v1/services/:id', requireAdmin, requireRole('CONTENT_MANAGER'), async (req, res) => { try { await prisma.serviceItem.delete({ where: { id: String(req.params.id) } }); res.status(204).end(); } catch { res.status(404).json({ error: 'Service not found.' }); } });
app.get('/api/v1/blogs', async (_req, res) => res.json({ blogs: await prisma.blog.findMany({ where: { status: 'PUBLISHED', publishedAt: { lte: new Date() } }, orderBy: { publishedAt: 'desc' } }) }));
app.get('/api/v1/admin/blogs', requireAdmin, requireRole('CONTENT_MANAGER'), async (req, res) => {
  const query = typeof req.query.q === 'string' ? req.query.q.trim() : '';
  const status = req.query.status === 'DRAFT' || req.query.status === 'PUBLISHED' ? req.query.status : undefined;
  const blogs = await prisma.blog.findMany({ where: { ...(status ? { status } : {}), ...(query ? { OR: [{ title: { contains: query } }, { slug: { contains: query } }, { category: { contains: query } }] } : {}) }, orderBy: [{ updatedAt: 'desc' }] });
  res.json({ blogs });
});
app.get('/api/v1/blogs/:slug', async (req, res) => { const blog = await prisma.blog.findFirst({ where: { slug: String(req.params.slug), status: 'PUBLISHED', publishedAt: { lte: new Date() } } }); return blog ? res.json({ blog }) : res.status(404).json({ error: 'Article not found.' }); });
app.post('/api/v1/blogs', requireAdmin, requireRole('CONTENT_MANAGER'), async (req, res) => {
  const parsed = z.object({ slug: z.string().regex(/^[a-z0-9-]+$/), title: z.string().min(3).max(240), category: z.string().max(100), content: z.string().min(1), status: z.enum(['DRAFT','PUBLISHED']).default('DRAFT'), publishedAt: z.string().datetime().nullable().optional(), seoTitle: z.string().max(240).nullable().optional(), seoDescription: z.string().max(500).nullable().optional() }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid blog.' });
  res.status(201).json({ blog: await prisma.blog.create({ data: { ...parsed.data, publishedAt: parsed.data.publishedAt ? new Date(parsed.data.publishedAt) : null } }) });
});
app.patch('/api/v1/blogs/:id', requireAdmin, requireRole('CONTENT_MANAGER'), async (req, res) => {
  const parsed = z.object({ slug: z.string().regex(/^[a-z0-9-]+$/).max(180).optional(), title: z.string().min(3).max(240).optional(), category: z.string().max(100).optional(), content: z.string().min(1).optional(), status: z.enum(['DRAFT','PUBLISHED']).optional(), publishedAt: z.string().datetime().nullable().optional(), seoTitle: z.string().max(240).nullable().optional(), seoDescription: z.string().max(500).nullable().optional() }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid blog update.' });
  const data = { ...parsed.data, ...(parsed.data.publishedAt ? { publishedAt: new Date(parsed.data.publishedAt) } : {}) };
  try { res.json({ blog: await prisma.blog.update({ where: { id: String(req.params.id) }, data }) }); } catch { res.status(404).json({ error: 'Blog not found or slug already in use.' }); }
});
app.delete('/api/v1/blogs/:id', requireAdmin, requireRole('CONTENT_MANAGER'), async (req, res) => { try { await prisma.blog.delete({ where: { id: String(req.params.id) } }); res.status(204).end(); } catch { res.status(404).json({ error: 'Blog not found.' }); } });
app.get('/api/v1/pages/:slug', async (req, res) => { const page = await prisma.websitePage.findFirst({ where: { slug: String(req.params.slug), published: true } }); return page ? res.json({ page }) : res.status(404).json({ error: 'Page not found.' }); });
app.get('/api/v1/admin/pages', requireAdmin, requireRole('CONTENT_MANAGER'), async (_req, res) => res.json({ pages: await prisma.websitePage.findMany({ orderBy: { slug: 'asc' } }) }));
app.post('/api/v1/pages', requireAdmin, requireRole('CONTENT_MANAGER'), async (req, res) => { const p = z.object({ slug: z.string().regex(/^[a-z0-9-]+$/).max(120), content: z.record(z.string(), z.unknown()), published: z.boolean().default(false) }).safeParse(req.body); if (!p.success) return res.status(400).json({ error: 'Invalid page content.' }); const data = { content: p.data.content as Prisma.InputJsonValue, published: p.data.published }; try { res.status(201).json({ page: await prisma.websitePage.create({ data: { slug: p.data.slug, ...data } }) }); } catch { res.status(409).json({ error: 'Page slug already exists.' }); } });
app.patch('/api/v1/pages/:slug', requireAdmin, requireRole('CONTENT_MANAGER'), async (req, res) => { const parsed = z.object({ content: z.record(z.string(), z.unknown()), published: z.boolean() }).safeParse(req.body); if (!parsed.success) return res.status(400).json({ error: 'Invalid page content.' }); const data = { ...parsed.data, content: parsed.data.content as Prisma.InputJsonValue }; res.json({ page: await prisma.websitePage.upsert({ where: { slug: String(req.params.slug) }, create: { slug: String(req.params.slug), ...data }, update: data }) }); });
app.delete('/api/v1/pages/:slug', requireAdmin, requireRole('CONTENT_MANAGER'), async (req, res) => { try { await prisma.websitePage.delete({ where: { slug: String(req.params.slug) } }); res.status(204).end(); } catch { res.status(404).json({ error: 'Page not found.' }); } });
start(app, 'PORT_CONTENT', 5005);
