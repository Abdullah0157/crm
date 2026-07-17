import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import * as bcrypt from 'bcrypt';

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL! });
const prisma = new PrismaClient({ adapter } as any);

async function main() {
  console.log('Seeding database...');

  // ─── Pipeline Stages ─────────────────────────────────────────────────────────
  const stages = [
    { name: 'New Lead',          displayOrder: 1, bgColor: '#6366f1' },
    { name: 'Bid Sent',          displayOrder: 2, bgColor: '#8b5cf6' },
    { name: 'Response Received', displayOrder: 3, bgColor: '#3b82f6' },
    { name: 'Meeting Booked',    displayOrder: 4, bgColor: '#06b6d4' },
    { name: 'Meeting Done',      displayOrder: 5, bgColor: '#10b981' },
    { name: 'Negotiation',       displayOrder: 6, bgColor: '#f59e0b' },
    { name: 'Onboarded / Won',   displayOrder: 7, bgColor: '#22c55e' },
    { name: 'Lost / Dead',       displayOrder: 8, bgColor: '#ef4444' },
  ];

  for (const stage of stages) {
    await prisma.crmPipelineStage.upsert({
      where: { id: stages.indexOf(stage) + 1 },
      update: {},
      create: stage,
    });
  }
  console.log(`  ✓ ${stages.length} pipeline stages`);

  // ─── Sources ─────────────────────────────────────────────────────────────────
  const sources = [
    // Freelance Platforms
    { name: 'Upwork — Agency',    platform: 'Upwork',         connectType: 'Agency',   hasConnects: true },
    { name: 'Upwork — Personal',  platform: 'Upwork',         connectType: 'Personal', hasConnects: true },
    { name: 'Fiverr',             platform: 'Fiverr',         connectType: null,       hasConnects: false },
    { name: 'Freelancer.com',     platform: 'Freelancer',     connectType: null,       hasConnects: false },
    { name: 'Guru',               platform: 'Guru',           connectType: null,       hasConnects: false },
    { name: 'PeoplePerHour',      platform: 'PeoplePerHour',  connectType: null,       hasConnects: false },
    { name: 'Toptal',             platform: 'Toptal',         connectType: null,       hasConnects: false },
    { name: 'Contra',             platform: 'Contra',         connectType: null,       hasConnects: false },
    { name: '99designs',          platform: '99designs',      connectType: null,       hasConnects: false },
    // Professional Networks
    { name: 'LinkedIn — Outreach', platform: 'LinkedIn',      connectType: 'Personal', hasConnects: true },
    { name: 'LinkedIn — Inbound',  platform: 'LinkedIn',      connectType: null,       hasConnects: false },
    { name: 'AngelList / Wellfound', platform: 'AngelList',   connectType: null,       hasConnects: false },
    { name: 'Clutch.co',          platform: 'Clutch',         connectType: null,       hasConnects: false },
    { name: 'Crunchbase',         platform: 'Crunchbase',     connectType: null,       hasConnects: false },
    // Social Media
    { name: 'Facebook / Meta Ads', platform: 'Facebook',      connectType: null,       hasConnects: false },
    { name: 'Instagram',           platform: 'Instagram',     connectType: null,       hasConnects: false },
    { name: 'Twitter / X',         platform: 'Twitter',       connectType: null,       hasConnects: false },
    { name: 'Reddit',              platform: 'Reddit',        connectType: null,       hasConnects: false },
    { name: 'Discord Communities', platform: 'Discord',       connectType: null,       hasConnects: false },
    { name: 'Slack Communities',   platform: 'Slack',         connectType: null,       hasConnects: false },
    { name: 'YouTube',             platform: 'YouTube',       connectType: null,       hasConnects: false },
    { name: 'TikTok',              platform: 'TikTok',        connectType: null,       hasConnects: false },
    // Outbound
    { name: 'Cold Email',          platform: 'Outbound',      connectType: null,       hasConnects: false },
    { name: 'Cold Calling',        platform: 'Outbound',      connectType: null,       hasConnects: false },
    { name: 'WhatsApp Outreach',   platform: 'Outbound',      connectType: null,       hasConnects: false },
    { name: 'Apollo.io',           platform: 'Apollo',        connectType: null,       hasConnects: false },
    { name: 'ZoomInfo',            platform: 'ZoomInfo',      connectType: null,       hasConnects: false },
    { name: 'Hunter.io',           platform: 'Hunter',        connectType: null,       hasConnects: false },
    // Inbound / Other
    { name: 'Website / Contact Form', platform: 'Inbound',    connectType: null,       hasConnects: false },
    { name: 'Google Ads',          platform: 'Google',        connectType: null,       hasConnects: false },
    { name: 'Direct Referral',     platform: 'Referral',      connectType: null,       hasConnects: false },
    { name: 'Partner Referral',    platform: 'Referral',      connectType: null,       hasConnects: false },
    { name: 'Employee Referral',   platform: 'Referral',      connectType: null,       hasConnects: false },
    { name: 'Conference / Event',  platform: 'Event',         connectType: null,       hasConnects: false },
    { name: 'Bark.com',            platform: 'Bark',          connectType: null,       hasConnects: false },
    { name: 'Indeed',              platform: 'Indeed',        connectType: null,       hasConnects: false },
    { name: 'Product Hunt',        platform: 'ProductHunt',   connectType: null,       hasConnects: false },
  ];

  for (const source of sources) {
    await prisma.crmSource.upsert({
      where: { id: sources.indexOf(source) + 1 },
      update: {},
      create: source,
    });
  }
  console.log(`  ✓ ${sources.length} sources`);

  // ─── Services ─────────────────────────────────────────────────────────────────
  const services = [
    // Development
    { name: 'Web Development',              category: 'Development' },
    { name: 'Mobile Development',           category: 'Development' },
    { name: 'Flutter / React Native',       category: 'Development' },
    { name: 'React / Next.js Development',  category: 'Development' },
    { name: 'WordPress Development',        category: 'Development' },
    { name: 'Shopify / E-commerce',         category: 'Development' },
    { name: 'Python / Django Development',  category: 'Development' },
    { name: 'API Integration',              category: 'Development' },
    { name: 'DevOps / Cloud Infrastructure', category: 'Development' },
    { name: 'QA / Software Testing',        category: 'Development' },
    { name: 'Database Management',          category: 'Development' },
    { name: 'AI / ML Solutions',            category: 'Development' },
    { name: 'Chatbot Development',          category: 'Development' },
    { name: 'Blockchain / Web3',            category: 'Development' },
    // Design
    { name: 'UI/UX Design',                 category: 'Design' },
    { name: 'Graphic Design',               category: 'Design' },
    { name: 'Logo & Branding',              category: 'Design' },
    { name: 'Video Editing / Production',   category: 'Design' },
    { name: 'Animation / Motion Graphics',  category: 'Design' },
    { name: 'Presentation Design',          category: 'Design' },
    // Marketing
    { name: 'Digital Marketing',            category: 'Marketing' },
    { name: 'SEO',                          category: 'Marketing' },
    { name: 'SEM / Google Ads / PPC',       category: 'Marketing' },
    { name: 'Social Media Marketing',       category: 'Marketing' },
    { name: 'Email Marketing',              category: 'Marketing' },
    { name: 'Content Writing / Copywriting', category: 'Marketing' },
    { name: 'Influencer Marketing',         category: 'Marketing' },
    // BPO / Support
    { name: 'BPO — Business Process Outsourcing', category: 'BPO' },
    { name: 'Lead Generation',              category: 'BPO' },
    { name: 'Appointment Setting',          category: 'BPO' },
    { name: 'Cold Calling',                 category: 'BPO' },
    { name: 'Customer Support',             category: 'BPO' },
    { name: 'Virtual Assistant',            category: 'BPO' },
    { name: 'Data Entry',                   category: 'BPO' },
    { name: 'CRM Management',               category: 'BPO' },
    { name: 'Research & Analysis',          category: 'BPO' },
    // Consulting / Back Office
    { name: 'Business Consulting',          category: 'Consulting' },
    { name: 'IT Support',                   category: 'Consulting' },
    { name: 'Accounting / Bookkeeping',     category: 'Consulting' },
    { name: 'HR / Recruitment',             category: 'Consulting' },
    { name: 'Translation / Localization',   category: 'Consulting' },
    { name: 'Project Management',           category: 'Consulting' },
  ];

  for (const service of services) {
    await prisma.crmService.upsert({
      where: { id: services.indexOf(service) + 1 },
      update: {},
      create: service,
    });
  }
  console.log(`  ✓ ${services.length} services`);

  // ─── Payment Structures ───────────────────────────────────────────────────────
  const paymentStructures = [
    'Fixed Price',
    'Hourly Rate',
    'Monthly Retainer',
    'Milestone-based',
    'Installments',
    'Deposit + Balance',
    'Per Lead',
    'Per Word',
    'Revenue Share',
    'Commission-based',
    'Subscription',
    'Pay-as-you-go',
    'Project-based Retainer',
  ];

  for (const name of paymentStructures) {
    await prisma.crmPaymentStructure.upsert({
      where: { id: paymentStructures.indexOf(name) + 1 },
      update: {},
      create: { name },
    });
  }
  console.log(`  ✓ ${paymentStructures.length} payment structures`);

  // ─── Payment Methods ──────────────────────────────────────────────────────────
  const paymentMethods = [
    'Upwork Escrow',
    'Fiverr Escrow',
    'Freelancer.com Escrow',
    'Guru SafePay',
    'PeoplePerHour Escrow',
    'PayPal',
    'Payoneer',
    'Wise (TransferWise)',
    'Stripe',
    'Skrill',
    'Venmo',
    'Revolut',
    'Paysend',
    'Bank Wire Transfer (International)',
    'IBFT (Local Bank Transfer)',
    'ACH Transfer (US)',
    'SEPA Transfer (EU)',
    'Direct Deposit',
    'Bitcoin (BTC)',
    'USDT (Tether)',
    'Ethereum (ETH)',
    'Binance Pay',
    'Cash',
    'Cheque',
    'Western Union',
    'MoneyGram',
    'Ria Money Transfer',
  ];

  for (const name of paymentMethods) {
    await prisma.crmPaymentMethod.upsert({
      where: { id: paymentMethods.indexOf(name) + 1 },
      update: {},
      create: { name },
    });
  }
  console.log(`  ✓ ${paymentMethods.length} payment methods`);

  // ─── SuperAdmin user ──────────────────────────────────────────────────────────
  const existing = await prisma.crmUser.findUnique({ where: { email: 'admin@elitetechlogix.com' } });
  if (!existing) {
    const passwordHash = await bcrypt.hash('Admin@123', 10);
    await prisma.crmUser.create({
      data: {
        fullName: 'Super Admin',
        email: 'admin@elitetechlogix.com',
        passwordHash,
        role: 'SuperAdmin',
        workCode: 'SA-001',
      },
    });
    console.log('  ✓ SuperAdmin user created (admin@elitetechlogix.com / Admin@123)');
  } else {
    console.log('  ✓ SuperAdmin user already exists');
  }

  console.log('\nSeed complete.');
}

main()
  .catch((e) => { console.error(e); process.exit(1); })
  .finally(async () => { await prisma.$disconnect(); });
