// QR transfer for compact payloads (program template, single day log):
// gzip + base64 JSON → QR (local lib, no service). Warn when > ~2KB and fall back to .gymos.

import { gzip, ungzip } from 'pako';
import QRCode from 'qrcode';

export const QR_SAFE_LIMIT_BYTES = 1800; // stay under QR v40 capacity with margin

export interface QrPayload<T> {
  format: 'formos-qr';
  kind: 'program' | 'session_day';
  createdAt: number;
  deviceId: string;
  payload: T;
}

export function encodeQrPayload<T>(payload: QrPayload<T>): string {
  const json = JSON.stringify(payload);
  const gz = gzip(json);
  let binary = '';
  for (let i = 0; i < gz.length; i++) binary += String.fromCharCode(gz[i]);
  return `FQ1:${btoa(binary)}`;
}

export function decodeQrPayload<T>(text: string): QrPayload<T> | null {
  try {
    if (!text.startsWith('FQ1:')) return null;
    const binary = atob(text.slice(4));
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    const json = new TextDecoder().decode(ungzip(bytes));
    return JSON.parse(json) as QrPayload<T>;
  } catch {
    return null;
  }
}

export function qrSizeBytes<T>(payload: QrPayload<T>): number {
  return encodeQrPayload(payload).length;
}

export async function renderQr(text: string, canvas: HTMLCanvasElement, scale = 6): Promise<void> {
  await QRCode.toCanvas(canvas, text, {
    width: 512,
    margin: 2,
    color: { dark: '#0A0D10', light: '#E6EDF3' },
    errorCorrectionLevel: 'M',
  });
  void scale;
}

export async function scanQrFromFile(file: File): Promise<string | null> {
  // Camera-based scanning stays 100% client-side; using BarcodeDetector when available.
  const img = document.createElement('img');
  const url = URL.createObjectURL(file);
  img.src = url;
  await img.decode().catch(() => undefined);
  URL.revokeObjectURL(url);
  const w = 'BarcodeDetector' in window ? new (window as unknown as { BarcodeDetector: new (o: object) => { detect: (src: CanvasImageSource) => Promise<{ rawValue: string }[]> } }).BarcodeDetector({ formats: ['qr_code'] }) : null;
  if (w) {
    try {
      const codes = await w.detect(img);
      return codes[0]?.rawValue ?? null;
    } catch {
      return null;
    }
  }
  return null;
}