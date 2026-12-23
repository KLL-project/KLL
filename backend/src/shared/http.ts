import express, { type Express, type Request, type Response, type NextFunction } from 'express';
import helmet from 'helmet';
import cors from 'cors';
import rateLimit from 'express-rate-limit';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { identityDb } from './prisma';

export function makeApp(service: string, readyProbe: () => Promise<unknown>): Express {
  const app = express();
  app.disable('x-powered-by');
  app.use(helmet());
  const allowedOrigins = (process.env.PUBLIC_ORIGIN || 'http://localhost:5500').split(',').map((origin) => origin.trim()).filter(Boolean);
  app.use(cors({ origin: allowedOrigins, credentials: true }));
  app.use(express.json({ limit: '7mb' }));
  app.use(rateLimit({ windowMs: 60_000, limit: 120, standardHeaders: true, legacyHeaders: false }));
  app.get('/health', (_req, res) => res.json({ service, status: 'ok' }));
  app.get('/ready', async (_req, res) => {
    try { await readyProbe(); res.json({ service, ready: true }); }
    catch { res.status(503).json({ service, ready: false }); }
  });
  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    const error = err as { status?: number; message?: string };
    res.status(error.status && error.status >= 400 ? error.status : 500).json({ error: error.status ? error.message : 'Internal server error.' });
  });
  return app;
}

export async function requireAdmin(req: Request, res: Response, next: NextFunction) {
  const token = req.headers.authorization?.replace(/^Bearer\s+/i, '');
  if (!token) return res.status(401).json({ error: 'Authentication required.' });
  try {
    const payload = jwt.verify(token, process.env.JWT_ACCESS_SECRET || '');
    const subject = typeof payload === 'string' ? '' : payload.sub;
    const user = await identityDb.adminUser.findUnique({ where: { id: String(subject || '') }, select: { active: true } });
    if (!user?.active) return res.status(403).json({ error: 'Administrator account is inactive or missing.' });
    const assignments = await identityDb.userRole.findMany({ where: { userId: String(subject) }, include: { role: true } });
    const roles = assignments.map((item) => item.role.name);
    if (!roles.some((role) => ['SUPER_ADMIN','ADMIN','CONTENT_MANAGER','ENQUIRY_MANAGER','REVIEW_MANAGER'].includes(role))) return res.status(403).json({ error: 'Administrator role required.' });
    if (typeof payload !== 'string') payload.roles = roles;
    (req as Request & { admin?: jwt.JwtPayload | string }).admin = payload; return next();
  }
  catch { return res.status(401).json({ error: 'Invalid or expired access token.' }); }
}
export function requireRole(role: string) {
  return (req: Request, res: Response, next: NextFunction) => {
    const payload = (req as Request & { admin?: jwt.JwtPayload | string }).admin;
    const roles = typeof payload === 'string' || !payload ? [] : payload.roles;
    if (!Array.isArray(roles) || (!roles.includes(role) && !roles.includes('ADMIN') && !roles.includes('SUPER_ADMIN'))) return res.status(403).json({ error: `${role} role required.` });
    return next();
  };
}

export function start(app: Express, portKey: string, fallback: number) {
  const port = Number(process.env[portKey] || fallback);
  app.listen(port, '127.0.0.1', () => console.log(`${portKey} listening on 127.0.0.1:${port}`));
}

export const eligibilitySettingsInput = z.object({
  maxFoirPercent: z.number().min(1).max(100), salariedMaxAge: z.number().int().min(18).max(80),
  businessMaxAge: z.number().int().min(18).max(90), defaultInterestRate: z.number().min(0).max(60),
  maxTenureYears: z.number().int().min(1).max(50), salariedMaturityAge: z.number().int().min(18).max(90),
  businessMaturityAge: z.number().int().min(18).max(100),
});

export function emi(principal: number, annualRate: number, months: number) {
  if (annualRate === 0) return principal / months;
  const monthly = annualRate / 1200;
  const factor = (1 + monthly) ** months;
  return principal * monthly * factor / (factor - 1);
}
