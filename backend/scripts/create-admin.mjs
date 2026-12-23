import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { PrismaClient } from '../generated/kll_identity_db/index.js';
import { createAdapter } from './db-adapter.mjs';
const email = process.env.KLL_ADMIN_EMAIL;
const password = process.env.KLL_ADMIN_PASSWORD;
const displayName = process.env.KLL_ADMIN_NAME || 'KLL Administrator';
if (!email || !password || password.length < 12) throw new Error('Set KLL_ADMIN_EMAIL and KLL_ADMIN_PASSWORD (at least 12 characters) in the local environment.');
const prisma = new PrismaClient({ adapter: createAdapter('KLL_IDENTITY_DB_DATABASE_URL') });
try {
  const passwordHash = await bcrypt.hash(password, 12);
  const user = await prisma.adminUser.upsert({ where: { email: email.toLowerCase() }, create: { email: email.toLowerCase(), displayName, passwordHash }, update: { displayName, passwordHash, active: true } });
  const role = await prisma.role.upsert({ where: { name: 'SUPER_ADMIN' }, create: { name: 'SUPER_ADMIN' }, update: {} });
  await prisma.userRole.upsert({ where: { userId_roleId: { userId: user.id, roleId: role.id } }, create: { userId: user.id, roleId: role.id }, update: {} });
  console.log(JSON.stringify({ adminCreatedOrUpdated: true, role: role.name }));
} finally { await prisma.$disconnect(); }
