import { randomBytes } from 'node:crypto';
import { z } from 'zod';
import { makeApp, requireAdmin, requireRole, start } from '../shared/http';
import { enquiryDb as prisma } from '../shared/prisma';
const app = makeApp('enquiry', () => prisma.$queryRaw`SELECT 1`);
const input = z.object({ name: z.string().trim().min(2).max(120), phone: z.string().regex(/^\+?91[ -]?[6-9]\d{9}$/), email: z.string().email().max(254), service: z.string().min(1).max(120), message: z.string().trim().min(1).max(4000), source: z.string().max(80).optional() });
app.post('/api/v1/enquiries', async (req, res) => {
  const parsed = input.safeParse(req.body); if (!parsed.success) return res.status(400).json({ error: 'Invalid enquiry details.', details: parsed.error.flatten() });
  const reference = `ENQ-${Date.now().toString(36).toUpperCase()}-${randomBytes(3).toString('hex').toUpperCase()}`;
  const item = await prisma.enquiry.create({ data: { ...parsed.data, reference, source: parsed.data.source || 'website' } });
  res.status(201).json({ id: item.id, reference: item.reference, status: item.status, createdAt: item.createdAt });
});
app.get('/api/v1/enquiries', requireAdmin, requireRole('ENQUIRY_MANAGER'), async (req, res) => {
  const status = typeof req.query.status === 'string' ? req.query.status : undefined;
  const search = typeof req.query.q === 'string' ? req.query.q : undefined;
  const items = await prisma.enquiry.findMany({ where: { status, ...(search ? { OR: [{ name: { contains: search } }, { email: { contains: search } }, { phone: { contains: search } }, { reference: { contains: search } }] } : {}) }, orderBy: { createdAt: 'desc' }, take: 500 });
  res.json({ enquiries: items });
});
app.patch('/api/v1/enquiries/:id', requireAdmin, requireRole('ENQUIRY_MANAGER'), async (req, res) => {
  const parsed = z.object({ status: z.enum(['NEW','CONTACTED','FOLLOW_UP','IN_PROGRESS','CONVERTED','CLOSED']).optional(), notes: z.string().max(4000).optional(), assignedTo: z.string().uuid().nullable().optional() }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid enquiry update.' });
  try {
    const id = String(req.params.id);
    const result = await prisma.$transaction(async (tx) => {
      const before = await tx.enquiry.findUnique({ where: { id } });
      if (!before) return null;
      const updated = await tx.enquiry.update({ where: { id }, data: parsed.data });
      const actor = (req as typeof req & { admin?: { sub?: string } }).admin?.sub;
      if (parsed.data.status && parsed.data.status !== before.status) await tx.enquiryStatusHistory.create({ data: { enquiryId: id, oldStatus: before.status, newStatus: parsed.data.status, changedBy: actor } });
      if (parsed.data.notes && parsed.data.notes !== before.notes) await tx.enquiryNote.create({ data: { enquiryId: id, authorId: actor, note: parsed.data.notes } });
      if (parsed.data.assignedTo) await tx.enquiryAssignment.create({ data: { enquiryId: id, assignedTo: parsed.data.assignedTo } });
      return updated;
    });
    if (!result) return res.status(404).json({ error: 'Enquiry not found.' });
    res.json({ enquiry: result });
  }
  catch { res.status(404).json({ error: 'Enquiry not found.' }); }
});
start(app, 'PORT_ENQUIRY', 5002);
