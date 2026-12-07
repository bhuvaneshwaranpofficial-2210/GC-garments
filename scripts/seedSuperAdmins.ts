import 'dotenv/config';
import { seedBootstrapSuperAdmins } from '../server/services/workerAuthService';
import { disconnectPrisma } from '../server/prisma';

async function main() {
  const results = await seedBootstrapSuperAdmins();
  console.log('Bootstrap Super Admin Seed Results:');
  for (const r of results) {
    console.log(` - ${r.email} | userId=${r.userId} | status=${r.status} | activationEmailed=${r.activationEmailed}`);
  }
}

main()
  .catch((err) => {
    console.error('Seed failed:', err?.message || err);
    process.exit(1);
  })
  .finally(async () => {
    await disconnectPrisma();
  });
