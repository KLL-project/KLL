import { PrismaClient as IdentityClient } from '../../generated/kll_identity_db';
import { PrismaClient as EnquiryClient } from '../../generated/kll_enquiry_db';
import { PrismaClient as LoanClient } from '../../generated/kll_loan_db';
import { PrismaClient as CalculatorClient } from '../../generated/kll_calculator_db';
import { PrismaClient as ContentClient } from '../../generated/kll_content_db';
import { PrismaClient as FaqClient } from '../../generated/kll_faq_db';
import { PrismaClient as FeedbackClient } from '../../generated/kll_feedback_db';
import { PrismaClient as PartnerClient } from '../../generated/kll_partner_db';
import { PrismaClient as MediaClient } from '../../generated/kll_media_db';
import { PrismaMariaDb } from '@prisma/adapter-mariadb';
const log = process.env.NODE_ENV === 'development' ? ['error', 'warn'] as const : ['error'] as const;
function adapter(variable: string) {
  const value = process.env[variable]; if (!value) throw new Error(`${variable} is required.`);
  const url = new URL(value);
  return new PrismaMariaDb({ host: url.hostname, port: Number(url.port || 3306), user: decodeURIComponent(url.username), password: decodeURIComponent(url.password), database: url.pathname.slice(1), connectionLimit: 2 });
}
function lazy<T extends object>(factory: () => T): T { let value: T | undefined; return new Proxy({} as T, { get(_target, property) { value ??= factory(); const member = Reflect.get(value, property, value) as unknown; return typeof member === 'function' ? member.bind(value) : member; } }); }
export const identityDb = lazy(() => new IdentityClient({ adapter: adapter('KLL_IDENTITY_DB_DATABASE_URL'), log: [...log] }));
export const enquiryDb = lazy(() => new EnquiryClient({ adapter: adapter('KLL_ENQUIRY_DB_DATABASE_URL'), log: [...log] }));
export const loanDb = lazy(() => new LoanClient({ adapter: adapter('KLL_LOAN_DB_DATABASE_URL'), log: [...log] }));
export const calculatorDb = lazy(() => new CalculatorClient({ adapter: adapter('KLL_CALCULATOR_DB_DATABASE_URL'), log: [...log] }));
export const contentDb = lazy(() => new ContentClient({ adapter: adapter('KLL_CONTENT_DB_DATABASE_URL'), log: [...log] }));
export const faqDb = lazy(() => new FaqClient({ adapter: adapter('KLL_FAQ_DB_DATABASE_URL'), log: [...log] }));
export const feedbackDb = lazy(() => new FeedbackClient({ adapter: adapter('KLL_FEEDBACK_DB_DATABASE_URL'), log: [...log] }));
export const partnerDb = lazy(() => new PartnerClient({ adapter: adapter('KLL_PARTNER_DB_DATABASE_URL'), log: [...log] }));
export const mediaDb = lazy(() => new MediaClient({ adapter: adapter('KLL_MEDIA_DB_DATABASE_URL'), log: [...log] }));
