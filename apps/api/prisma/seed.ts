import { PrismaClient, UserRole } from '@prisma/client';
import * as bcrypt from 'bcrypt';

const prisma = new PrismaClient();

async function main() {
  const passwordHash = await bcrypt.hash('Demo1234!', 12);

  const company = await prisma.company.upsert({
    where: { id: 'demo-company' },
    update: {},
    create: {
      id: 'demo-company',
      name: 'Acme Demo Corp',
      users: {
        create: [
          { email: 'owner@demo.com', name: 'Demo Owner', passwordHash, role: UserRole.OWNER },
          { email: 'agent@demo.com', name: 'Demo Agent', passwordHash, role: UserRole.AGENT },
        ],
      },
      followUpRules: {
        create: [
          { name: 'Recordatorio rapido', delayMinutes: 60, order: 1 },
          { name: 'Seguimiento del dia siguiente', delayMinutes: 60 * 24, order: 2 },
          { name: 'Seguimiento a los 3 dias', delayMinutes: 60 * 24 * 3, order: 3 },
          { name: 'Seguimiento semanal', delayMinutes: 60 * 24 * 7, order: 4 },
          { name: 'Ultimo seguimiento', delayMinutes: 60 * 24 * 15, order: 5 },
        ],
      },
      documents: {
        create: [
          {
            name: 'Catalogo de productos',
            type: 'pdf',
            fileUrl: 'https://example.com/files/catalogo.pdf',
            triggerKeywords: ['catalogo', 'catalog', 'productos'],
            description: 'Catalogo completo de productos y precios',
          },
          {
            name: 'Brochure institucional',
            type: 'pdf',
            fileUrl: 'https://example.com/files/brochure.pdf',
            triggerKeywords: ['brochure', 'folleto', 'informacion de la empresa'],
          },
        ],
      },
    },
  });

  // eslint-disable-next-line no-console
  console.log(`Seeded company ${company.name} (${company.id}) with demo users: owner@demo.com / agent@demo.com (password: Demo1234!)`);
}

main()
  .catch((error) => {
    // eslint-disable-next-line no-console
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
