import 'dotenv/config';
import fs from 'fs';
import path from 'path';
import jwt from 'jsonwebtoken';

const targetOrigin = process.env.SEED_TARGET_ORIGIN || 'https://girirajcitygarments.com';
const manifestPath = path.resolve(process.cwd(), 'scripts/migration/reports/media_migration_report.json');
const localRoot = path.resolve(process.cwd(), '.local_private_media');

async function main() {
  const jwtSecret = process.env.JWT_SECRET;
  if (!jwtSecret) throw new Error('JWT_SECRET is required in .env');

  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  const items: Array<{ fileId: string; fileKey: string; sha256: string; mimeType?: string }> = manifest.files || manifest.exported || [];
  if (items.length === 0) {
    throw new Error('No files found in media_migration_report.json');
  }

  const token = jwt.sign(
    {
      userId: 'USR-ADMIN-01',
      username: 'admin',
      fullName: 'Super Admin',
      role: 'SUPER_ADMIN',
      branchIds: ['BR-001'],
      tokenVersion: 0,
    },
    jwtSecret,
    { expiresIn: '1h' }
  );

  let okCount = 0;
  let failCount = 0;

  for (const item of items) {
    const localPath = path.join(localRoot, item.fileKey);
    if (!fs.existsSync(localPath)) {
      console.error(`MISSING LOCAL: ${item.fileId} -> ${localPath}`);
      failCount++;
      continue;
    }
    const buf = fs.readFileSync(localPath);
    const form = new FormData();
    form.append('fileId', item.fileId);
    const mime = item.mimeType || (item.fileKey.endsWith('.png') ? 'image/png' : item.fileKey.endsWith('.webp') ? 'image/webp' : 'image/jpeg');
    form.append('image', new Blob([buf], { type: mime }), path.basename(item.fileKey));

    const res = await fetch(`${targetOrigin}/api/media/admin/restore-binary`, {
      method: 'POST',
      headers: { Cookie: `giriraj_session=${token}` },
      body: form,
    });
    const text = await res.text();
    if (!res.ok) {
      console.error(`FAIL ${item.fileId} (${res.status}): ${text}`);
      failCount++;
    } else {
      okCount++;
      if (okCount % 10 === 0 || okCount === items.length) {
        console.log(`Seeded ${okCount}/${items.length}...`);
      }
    }
  }

  console.log(`Done. Uploaded: ${okCount}, Failed: ${failCount}`);
  if (failCount > 0) process.exit(1);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
