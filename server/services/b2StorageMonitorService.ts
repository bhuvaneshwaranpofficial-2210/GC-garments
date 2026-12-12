import { getPrisma } from '../prisma';
import { getB2Config, getSanitizedB2Status } from './backblazeB2Client';

export type StorageAlertLevel = 'OK' | 'WARNING' | 'ALERT';

export interface B2OperationCounters {
  uploads: number;
  uploadBytes: number;
  downloads: number;
  downloadBytes: number;
  deletes: number;
  headChecks: number;
  signedUrlsIssued: number;
  startedAt: string;
}

const counters: B2OperationCounters = {
  uploads: 0,
  uploadBytes: 0,
  downloads: 0,
  downloadBytes: 0,
  deletes: 0,
  headChecks: 0,
  signedUrlsIssued: 0,
  startedAt: new Date().toISOString(),
};

export function recordB2Operation(
  op: 'upload' | 'download' | 'delete' | 'head' | 'signedUrl',
  bytes = 0
): void {
  if (op === 'upload') {
    counters.uploads += 1;
    counters.uploadBytes += Math.max(0, bytes);
  } else if (op === 'download') {
    counters.downloads += 1;
    counters.downloadBytes += Math.max(0, bytes);
  } else if (op === 'delete') {
    counters.deletes += 1;
  } else if (op === 'head') {
    counters.headChecks += 1;
  } else if (op === 'signedUrl') {
    counters.signedUrlsIssued += 1;
  }
}

export function getB2OperationCounters(): B2OperationCounters {
  return { ...counters };
}

export function evaluateB2UsageAlert(
  totalB2Bytes: number,
  freeLimitBytes = getB2Config().freeStorageLimitBytes
): {
  alertLevel: StorageAlertLevel;
  usageRatio: number;
  billableBytes: number;
  estimatedMonthlyUsd: number;
  alertMessage: string | null;
} {
  const safeLimit = Math.max(1, freeLimitBytes);
  const usageRatio = totalB2Bytes / safeLimit;
  const billableBytes = Math.max(0, totalB2Bytes - safeLimit);
  // Backblaze B2 standard storage is ~$0.006 per GB-month beyond free 10 GB allowance
  const billableGb = billableBytes / (1024 * 1024 * 1024);
  const estimatedMonthlyUsd = Math.round(billableGb * 0.006 * 10000) / 10000;

  let alertLevel: StorageAlertLevel = 'OK';
  let alertMessage: string | null = null;
  if (usageRatio >= 1) {
    alertLevel = 'ALERT';
    alertMessage = `Backblaze B2 storage (${(totalB2Bytes / (1024 * 1024 * 1024)).toFixed(2)} GB) exceeded configured free allowance (${(safeLimit / (1024 * 1024 * 1024)).toFixed(2)} GB). Administrator review required; paid upgrades are never auto-enabled.`;
  } else if (usageRatio >= 0.8) {
    alertLevel = 'WARNING';
    alertMessage = `Backblaze B2 storage reached ${(usageRatio * 100).toFixed(1)}% of configured free allowance.`;
  }

  return {
    alertLevel,
    usageRatio,
    billableBytes,
    estimatedMonthlyUsd,
    alertMessage,
  };
}

export async function getB2StorageUsageReport() {
  const prisma = getPrisma();
  const cfg = getB2Config();

  const assets = await prisma.mediaAsset.findMany({
    where: { isDeleted: false },
    select: {
      storageType: true,
      category: true,
      visibility: true,
      fileSize: true,
    },
  });

  let totalBytes = 0;
  let b2ObjectCount = 0;
  let b2StoredBytes = 0;
  let filesystemObjectCount = 0;
  let filesystemStoredBytes = 0;
  const byCategory: Record<string, { count: number; bytes: number }> = {};

  for (const a of assets) {
    const size = Number(a.fileSize || 0);
    totalBytes += size;
    if (a.storageType === 'BACKBLAZE_B2') {
      b2ObjectCount += 1;
      b2StoredBytes += size;
    } else {
      filesystemObjectCount += 1;
      filesystemStoredBytes += size;
    }
    const cat = String(a.category || 'UNKNOWN');
    if (!byCategory[cat]) byCategory[cat] = { count: 0, bytes: 0 };
    byCategory[cat].count += 1;
    byCategory[cat].bytes += size;
  }

  const alert = evaluateB2UsageAlert(b2StoredBytes, cfg.freeStorageLimitBytes);

  return {
    checkedAt: new Date().toISOString(),
    b2: getSanitizedB2Status(),
    totals: {
      totalObjectCount: assets.length,
      totalStoredBytes: totalBytes,
      b2ObjectCount,
      b2StoredBytes,
      filesystemObjectCount,
      filesystemStoredBytes,
    },
    byCategory,
    costAndAlert: alert,
    processCounters: getB2OperationCounters(),
  };
}
