import { DeliverableRecord } from '../types/domain';

export function formatFileSize(bytes?: number): string {
  if (!bytes || !Number.isFinite(bytes) || bytes <= 0) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function getSafeExternalUrl(raw?: string): string | null {
  if (!raw || !raw.trim()) return null;
  try {
    const parsed = new URL(raw.trim());
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export function getDeliverableDisplayName(d: DeliverableRecord): string {
  const clean = (d.displayName || '').trim();
  if (clean) return clean;
  // Strip leading timestamp prefix added by server (e.g. 1797735517375-file.pdf)
  return d.fileName.replace(/^\d{10,15}-/, '') || d.fileName;
}

export function getDeliverableStoredName(d: DeliverableRecord): string {
  if (d.storageRef) {
    const parts = d.storageRef.split('/').filter(Boolean);
    if (parts.length > 0) return parts[parts.length - 1];
  }
  return d.fileName;
}

export interface SignedDownloadResult {
  url: string;
  viewUrl: string;
  fileName: string;
}

export async function signDeliverableDownload(
  d: DeliverableRecord,
): Promise<SignedDownloadResult> {
  const storedName = getDeliverableStoredName(d);
  const displayName = getDeliverableDisplayName(d);
  const res = await fetch('/api/files/sign-download', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      orderId: d.orderId,
      folder: 'FINAL_DELIVERABLES',
      fileName: storedName,
      displayName,
      ttlMinutes: 60,
    }),
  });
  let json: { url?: string; viewUrl?: string; fileName?: string; error?: string; code?: string } = {};
  try {
    json = await res.json();
  } catch {
    // non-JSON response
  }
  if (!res.ok || !json.url) {
    const err = new Error(json.error || 'Requested file not found in private order storage');
    (err as Error & { code?: string }).code = json.code;
    throw err;
  }
  return {
    url: json.url,
    viewUrl: json.viewUrl || json.url,
    fileName: json.fileName || displayName,
  };
}

export async function triggerBlobDownload(signedUrl: string, fileName: string): Promise<void> {
  const res = await fetch(signedUrl, { credentials: 'same-origin' });
  if (!res.ok) {
    let msg = `Download failed (${res.status})`;
    try {
      const json = await res.json();
      if (json?.error) msg = json.error;
    } catch {
      // keep status message
    }
    throw new Error(msg);
  }
  const blob = await res.blob();
  const objectUrl = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = objectUrl;
  anchor.download = fileName || 'deliverable';
  anchor.rel = 'noopener';
  anchor.style.display = 'none';
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  window.setTimeout(() => {
    URL.revokeObjectURL(objectUrl);
  }, 15_000);
}

export async function downloadAllAsZip(
  orderId: string,
  orderNumber: string,
  deliverables: DeliverableRecord[],
): Promise<{ fileCount: number }> {
  const fileNames = deliverables
    .filter((d) => Boolean(d.storageRef || d.fileName))
    .map((d) => getDeliverableStoredName(d));
  if (fileNames.length === 0) {
    throw new Error('No downloadable files available for ZIP archive.');
  }
  const res = await fetch('/api/delivery/package-zip', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ orderId, orderNumber, fileNames }),
  });
  const json = await res.json();
  if (!res.ok || !json.downloadUrl) {
    throw new Error(json.error || 'ZIP packaging failed');
  }
  await triggerBlobDownload(json.downloadUrl, json.zipName || `${orderNumber}-deliverables.zip`);
  return { fileCount: json.fileCount || fileNames.length };
}
