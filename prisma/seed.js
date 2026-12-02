const { PrismaClient } = require('@prisma/client');
const fs = require('fs');
const path = require('path');

// Load .env cleanly for standalone seeding
const envPath = path.join(__dirname, '..', '.env');
if (fs.existsSync(envPath)) {
  const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eqIdx = trimmed.indexOf('=');
    if (eqIdx === -1) continue;
    const key = trimmed.slice(0, eqIdx).trim();
    let val = trimmed.slice(eqIdx + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    if (!process.env[key]) {
      process.env[key] = val;
    }
  }
}

const prisma = new PrismaClient();

async function main() {
  console.log('Initializing clean Medora Clinic database (0 dummy doctors, stealth director only)...');

  const adminUsername = process.env.ADMIN_USERNAME;
  const adminHashB64 = process.env.ADMIN_PASSWORD_HASH_B64;

  if (!adminUsername || !adminHashB64) {
    throw new Error(
      'Missing ADMIN_USERNAME or ADMIN_PASSWORD_HASH_B64. Run "npm run secrets" and add the values to your environment.'
    );
  }

  const adminHash = Buffer.from(adminHashB64, 'base64').toString('utf8');

  await prisma.admin.upsert({
    where: { username: adminUsername },
    update: { password: adminHash },
    create: {
      username: adminUsername,
      password: adminHash,
    },
  });

  console.log('Database clean and ready (only private clinic director initialized).');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
