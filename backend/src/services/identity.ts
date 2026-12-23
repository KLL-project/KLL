import { randomBytes, createHash } from 'node:crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { makeApp, requireAdmin, requireRole, start } from '../shared/http';
import { identityDb as prisma } from '../shared/prisma';

const app = makeApp('identity', () => prisma.$queryRaw`SELECT 1`);
app.post('/api/v1/auth/login', async (req, res) => {
  const input = z.object({ email: z.string().email().max(254), password: z.string().min(1).max(200) }).safeParse(req.body);
  if (!input.success) return res.status(400).json({ error: 'Enter a valid email and password.' });
  const user = await prisma.adminUser.findUnique({ where: { email: input.data.email.toLowerCase() } });
  if (!user?.active || !await bcrypt.compare(input.data.password, user.passwordHash)) return res.status(401).json({ error: 'Email or password is incorrect.' });
  const assignments = await prisma.userRole.findMany({ where: { userId: user.id } });
  const assigned = assignments.length ? await prisma.role.findMany({ where: { id: { in: assignments.map((item) => item.roleId) } } }) : [];
  const roles = assigned.map((item) => item.name);
  const accessToken = jwt.sign({ sub: user.id, email: user.email, roles }, process.env.JWT_ACCESS_SECRET || '', { expiresIn: '15m' });
  const refresh = randomBytes(48).toString('base64url');
  await prisma.refreshToken.create({ data: { userId: user.id, tokenHash: createHash('sha256').update(refresh).digest('hex'), expiresAt: new Date(Date.now() + 30 * 86400000) } });
  res.json({ accessToken, refreshToken: refresh, user: { id: user.id, email: user.email, displayName: user.displayName } });
});
app.post('/api/v1/auth/refresh', async (req, res) => {
  const token = z.string().min(40).safeParse(req.body?.refreshToken);
  if (!token.success) return res.status(400).json({ error: 'Invalid refresh token.' });
  const tokenHash = createHash('sha256').update(token.data).digest('hex');
  const current = await prisma.refreshToken.findUnique({ where: { tokenHash } });
  if (!current || current.revokedAt || current.expiresAt < new Date()) return res.status(401).json({ error: 'Refresh token expired or revoked.' });
  const user = await prisma.adminUser.findUnique({ where: { id: current.userId } });
  if (!user?.active) return res.status(401).json({ error: 'Account inactive.' });
  const next = randomBytes(48).toString('base64url');
  await prisma.$transaction([prisma.refreshToken.update({ where: { id: current.id }, data: { revokedAt: new Date() } }), prisma.refreshToken.create({ data: { userId: user.id, tokenHash: createHash('sha256').update(next).digest('hex'), expiresAt: new Date(Date.now() + 30 * 86400000) } })]);
  const assignments = await prisma.userRole.findMany({ where: { userId: user.id } });
  const assigned = assignments.length ? await prisma.role.findMany({ where: { id: { in: assignments.map((item) => item.roleId) } } }) : [];
  const accessToken = jwt.sign({ sub: user.id, email: user.email, roles: assigned.map((item) => item.name) }, process.env.JWT_ACCESS_SECRET || '', { expiresIn: '15m' });
  res.json({ accessToken, refreshToken: next });
});
app.post('/api/v1/auth/logout', async (req, res) => {
  const token = z.string().min(40).safeParse(req.body?.refreshToken);
  if (!token.success) return res.status(400).json({ error: 'Invalid refresh token.' });
  const tokenHash = createHash('sha256').update(token.data).digest('hex');
  await prisma.refreshToken.updateMany({ where: { tokenHash, revokedAt: null }, data: { revokedAt: new Date() } });
  res.status(204).end();
});
app.get('/api/v1/auth/me', requireAdmin, async (req, res) => {
  const payload = (req as typeof req & { admin?: jwt.JwtPayload }).admin;
  const user = await prisma.adminUser.findUnique({ where: { id: String(payload?.sub || '') }, select: { id: true, email: true, displayName: true, active: true } });
  return user ? res.json({ user, roles: payload?.roles || [] }) : res.status(404).json({ error: 'Admin user not found.' });
});
app.get('/api/v1/admin/users', requireAdmin, requireRole('SUPER_ADMIN'), async (_req, res) => {
  const users = await prisma.adminUser.findMany({ select: { id: true, email: true, displayName: true, active: true, createdAt: true, userRoles: { include: { role: true } } } });
  res.json({ users: users.map(({ userRoles, ...user }) => ({ ...user, roles: userRoles.map((item) => item.role.name) })) });
});
app.get('/api/v1/admin/roles', requireAdmin, requireRole('SUPER_ADMIN'), async (_req, res) => {
  const roles = await prisma.role.findMany({ include: { permissions: { include: { permission: true } } }, orderBy: { name: 'asc' } });
  res.json({ roles: roles.map(({ permissions, ...role }) => ({ ...role, permissions: permissions.map((x) => x.permission.key) })) });
});
app.patch('/api/v1/admin/users/:id/role', requireAdmin, requireRole('SUPER_ADMIN'), async (req, res) => {
  const parsed = z.object({ role: z.enum(['ADMIN','CONTENT_MANAGER','ENQUIRY_MANAGER','REVIEW_MANAGER']), active: z.boolean().optional() }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Choose a supported role and account status.' });
  const id = String(req.params.id); const actor = (req as typeof req & { admin?: jwt.JwtPayload }).admin?.sub;
  if (id === actor && parsed.data.active === false) return res.status(400).json({ error: 'You cannot deactivate your current session account.' });
  try { const user = await prisma.adminUser.update({ where: { id }, data: { ...(parsed.data.active === undefined ? {} : { active: parsed.data.active }) } }); const role = await prisma.role.upsert({ where: { name: parsed.data.role }, create: { name: parsed.data.role }, update: {} }); await prisma.$transaction([prisma.userRole.deleteMany({ where: { userId: id } }), prisma.userRole.create({ data: { userId: id, roleId: role.id } }), prisma.auditLog.create({ data: { actorId: String(actor || ''), action: 'user.role.updated', entity: 'AdminUser', entityId: id, detail: { role: role.name, active: user.active } } })]); res.json({ user: { id: user.id, email: user.email, displayName: user.displayName, active: user.active, role: role.name } }); } catch { res.status(404).json({ error: 'Admin user not found.' }); }
});
app.delete('/api/v1/admin/users/:id', requireAdmin, requireRole('SUPER_ADMIN'), async (req, res) => {
  const id = String(req.params.id); const actor = (req as typeof req & { admin?: jwt.JwtPayload }).admin?.sub;
  if (id === actor) return res.status(400).json({ error: 'You cannot delete your current account.' });
  try { await prisma.userRole.deleteMany({ where: { userId: id } }); await prisma.refreshToken.deleteMany({ where: { userId: id } }); await prisma.auditLog.create({ data: { actorId: String(actor || ''), action: 'user.deleted', entity: 'AdminUser', entityId: id } }); await prisma.adminUser.delete({ where: { id } }); res.status(204).end(); } catch { res.status(404).json({ error: 'Admin user not found.' }); }
});
app.post('/api/v1/admin/users', requireAdmin, requireRole('SUPER_ADMIN'), async (req, res) => {
  const parsed = z.object({ email: z.string().email().max(254), displayName: z.string().min(2).max(120), password: z.string().min(12).max(200), role: z.enum(['ADMIN','CONTENT_MANAGER','ENQUIRY_MANAGER','REVIEW_MANAGER']) }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid user, password, or role.' });
  const role = await prisma.role.findUnique({ where: { name: parsed.data.role } }) || await prisma.role.create({ data: { name: parsed.data.role } });
  const user = await prisma.adminUser.create({ data: { email: parsed.data.email.toLowerCase(), displayName: parsed.data.displayName, passwordHash: await bcrypt.hash(parsed.data.password, 12) } });
  await prisma.userRole.create({ data: { userId: user.id, roleId: role.id } });
  res.status(201).json({ user: { id: user.id, email: user.email, displayName: user.displayName, role: role.name } });
});
start(app, 'PORT_IDENTITY', 5001);
