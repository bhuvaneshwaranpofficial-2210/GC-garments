import 'dotenv/config';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import mongoose from 'mongoose';
import { mongoUri } from './mongoSource';

const DEFAULT_SNAPSHOT_DIR = path.resolve(process.cwd(), 'scripts/migration/snapshots/latest');

export async function exportMongoSnapshot(snapshotDir = DEFAULT_SNAPSHOT_DIR) {
  fs.mkdirSync(snapshotDir, { recursive: true });
  const mediaBinDir = path.join(snapshotDir, 'media_binaries');
  fs.mkdirSync(mediaBinDir, { recursive: true });

  const conn = await mongoose.connect(mongoUri, { serverSelectionTimeoutMS: 10000 });
  const db = conn.connection.db!;
  const collections = await db.listCollections().toArray();

  const manifest: {
    exportedAt: string;
    databaseName: string;
    counts: Record<string, number>;
    mediaChecksums: Array<{ fileId: string; fileSize: number; sha256: string; mimeType: string; category: string }>;
  } = {
    exportedAt: new Date().toISOString(),
    databaseName: conn.connection.name,
    counts: {},
    mediaChecksums: [],
  };

  for (const col of collections.sort((a, b) => a.name.localeCompare(b.name))) {
    if (col.name === 'media_assets') {
      const cursor = db.collection('media_assets').find({}).batchSize(5);
      const metaOnly: any[] = [];
      for await (const doc of cursor) {
        const { data, ...rest } = doc as any;
        let buf: Buffer | null = null;
        if (data) {
          buf = Buffer.isBuffer(data) ? data : Buffer.from(data.buffer || data);
        }
        if (buf && buf.length > 0) {
          const sha256 = crypto.createHash('sha256').update(buf).digest('hex');
          fs.writeFileSync(path.join(mediaBinDir, `${doc.fileId}.bin`), buf);
          manifest.mediaChecksums.push({
            fileId: String(doc.fileId),
            fileSize: buf.length,
            sha256,
            mimeType: String(doc.mimeType || 'image/jpeg'),
            category: String(doc.category || 'ORDER_REFERENCE'),
          });
        }
        metaOnly.push(rest);
      }
      manifest.counts[col.name] = metaOnly.length;
      fs.writeFileSync(path.join(snapshotDir, `${col.name}.json`), JSON.stringify(metaOnly, null, 2));
    } else {
      const docs = await db.collection(col.name).find({}).toArray();
      manifest.counts[col.name] = docs.length;
      fs.writeFileSync(path.join(snapshotDir, `${col.name}.json`), JSON.stringify(docs, null, 2));
    }
  }

  fs.writeFileSync(path.join(snapshotDir, 'manifest.json'), JSON.stringify(manifest, null, 2));
  await mongoose.disconnect();
  return manifest;
}

if (process.argv[1] && import.meta.url === `file:///${process.argv[1].replace(/\\/g, '/')}`) {
  exportMongoSnapshot()
    .then((m) => {
      console.log('MongoDB snapshot export complete. Counts:', JSON.stringify(m.counts));
      console.log('Exported media binaries:', m.mediaChecksums.length);
    })
    .catch((err) => {
      console.error('MongoDB export failed:', err);
      process.exit(1);
    });
}
