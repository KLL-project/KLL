import { createHash, randomUUID } from 'node:crypto';
import { mkdir, readFile, unlink, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { z } from 'zod';
import { makeApp, requireAdmin, requireRole, start } from '../shared/http';
import { feedbackDb, mediaDb, partnerDb } from '../shared/prisma';
const app = makeApp('media', () => mediaDb.$queryRaw`SELECT 1`);
const root = resolve(process.env.KLL_MEDIA_STORAGE_DIR || resolve(process.cwd(), 'backend', 'uploads'));
async function store(fileName: string, dataBase64: string, kind: string, consent: boolean, status: string) {
  const raw = dataBase64.replace(/^data:image\/(?:png|jpeg|webp);base64,/i, '');
  const bytes = Buffer.from(raw, 'base64');
  if (!bytes.length || bytes.length > 5 * 1024 * 1024 || bytes.toString('base64').replace(/=+$/, '') !== raw.replace(/=+$/, '')) throw new Error('Image must be valid and at most 5 MB.');
  let mimeType = ''; let suffix = '';
  if (bytes.subarray(0, 8).equals(Buffer.from([137,80,78,71,13,10,26,10]))) { mimeType = 'image/png'; suffix = '.png'; }
  else if (bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255) { mimeType = 'image/jpeg'; suffix = '.jpg'; }
  else if (bytes.toString('ascii', 0, 4) === 'RIFF' && bytes.toString('ascii', 8, 12) === 'WEBP') { mimeType = 'image/webp'; suffix = '.webp'; }
  if (!mimeType) throw new Error('Only PNG, JPEG, and WebP image content is accepted.');
  await mkdir(root, { recursive: true }); const storageKey = `${randomUUID()}${suffix}`; await writeFile(resolve(root, storageKey), bytes, { flag: 'wx' });
  try { return await mediaDb.mediaFile.create({ data: { storageKey, originalName: fileName.replace(/[\\/\0]/g, '_').slice(0,255), mimeType, sizeBytes: bytes.length, sha256: createHash('sha256').update(bytes).digest('hex'), kind, status, consent } }); }
  catch (error) { await unlink(resolve(root, storageKey)); throw error; }
}
const fileInput = z.object({ fileName: z.string().min(1).max(255), dataBase64: z.string().min(1) });
app.post('/api/v1/media', requireAdmin, requireRole('CONTENT_MANAGER'), async (req, res) => { const p = fileInput.safeParse(req.body); if (!p.success) return res.status(400).json({ error: 'Provide an image file.' }); try { const f = await store(p.data.fileName, p.data.dataBase64, 'CONTENT', false, 'APPROVED'); res.status(201).json({ media: { id: f.id, mimeType: f.mimeType, sizeBytes: f.sizeBytes, status: f.status } }); } catch (e) { res.status(400).json({ error: (e as Error).message }); } });
app.post('/api/v1/media/customer-photo', async (req, res) => { const p = fileInput.extend({ consent: z.literal(true) }).safeParse(req.body); if (!p.success) return res.status(400).json({ error: 'A valid photo and explicit display consent are required.' }); try { const f = await store(p.data.fileName, p.data.dataBase64, 'CUSTOMER_PHOTO', true, 'PENDING'); res.status(201).json({ media: { id: f.id, status: f.status } }); } catch (e) { res.status(400).json({ error: (e as Error).message }); } });
app.get('/api/v1/admin/media', requireAdmin, requireRole('CONTENT_MANAGER'), async (_req, res) => res.json({ media: await mediaDb.mediaFile.findMany({ orderBy: { createdAt: 'desc' }, select: { id: true, originalName: true, mimeType: true, sizeBytes: true, kind: true, status: true, consent: true, createdAt: true } }) }));
app.patch('/api/v1/admin/media/:id', requireAdmin, requireRole('CONTENT_MANAGER'), async (req, res) => { const p = z.object({ status: z.enum(['PENDING','APPROVED','REJECTED']), consent: z.boolean().optional() }).safeParse(req.body); if (!p.success) return res.status(400).json({ error: 'Invalid media moderation update.' }); try { const m = await mediaDb.mediaFile.update({ where: { id: String(req.params.id) }, data: p.data }); res.json({ media: { id: m.id, status: m.status, consent: m.consent } }); } catch { res.status(404).json({ error: 'Media not found.' }); } });
app.get('/api/v1/media/public/:id', async (req, res) => { const media = await mediaDb.mediaFile.findFirst({ where: { id: String(req.params.id), kind: 'CUSTOMER_PHOTO', status: 'APPROVED', consent: true } }); if (!media) return res.status(404).json({ error: 'Approved media not found.' }); res.type(media.mimeType).set('X-Content-Type-Options', 'nosniff').set('Cache-Control', 'public, max-age=300').send(await readFile(resolve(root, media.storageKey))); });
app.get('/api/v1/media/:id', requireAdmin, requireRole('CONTENT_MANAGER'), async (req, res) => { const media = await mediaDb.mediaFile.findUnique({ where: { id: String(req.params.id) } }); if (!media) return res.status(404).json({ error: 'Media not found.' }); res.type(media.mimeType).set('X-Content-Type-Options', 'nosniff').send(await readFile(resolve(root, media.storageKey))); });
app.delete('/api/v1/media/:id', requireAdmin, requireRole('CONTENT_MANAGER'), async (req, res) => { const id = String(req.params.id); const media = await mediaDb.mediaFile.findUnique({ where: { id } }); if (!media) return res.status(404).json({ error: 'Media not found.' }); const [feedback, testimonial, partner] = await Promise.all([feedbackDb.customerFeedback.count({ where: { mediaId: id } }), feedbackDb.testimonial.count({ where: { mediaId: id } }), partnerDb.partner.count({ where: { logoKey: id } })]); if (feedback + testimonial + partner) return res.status(409).json({ error: 'This media is linked to published or customer content. Remove the references before deletion.' }); await mediaDb.mediaFile.delete({ where: { id } }); await unlink(resolve(root, media.storageKey)).catch(() => undefined); res.status(204).end(); });
start(app, 'PORT_MEDIA', 5009);
