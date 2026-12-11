import * as ImagePicker from 'expo-image-picker';
import * as Sharing from 'expo-sharing';
import { File, Paths } from 'expo-file-system';
import type { ScanPage } from './types';

let counter = 0;
export const newId = () => `${Date.now().toString(36)}-${counter++}`;

export function makePage(uri: string, width: number, height: number): ScanPage {
  return { id: newId(), uri, width, height, rotation: 0, filter: 'original' };
}

export async function pickPhotos(): Promise<ScanPage[]> {
  const res = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsMultipleSelection: true,
    quality: 1,
    orderedSelection: true,
  });
  if (res.canceled) return [];
  return res.assets.map((a) => makePage(a.uri, a.width, a.height));
}

export function saveToCache(name: string, bytes: Uint8Array): File {
  const file = new File(Paths.cache, name);
  file.create({ overwrite: true });
  file.write(bytes);
  return file;
}

/** Opens the iOS share sheet ("Save to Files", AirDrop, Mail, Messages…). */
export async function shareFile(file: File) {
  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(file.uri, { mimeType: 'application/pdf', UTI: 'com.adobe.pdf', dialogTitle: '스캔 PDF 저장·공유' });
  }
}

export function formatSize(n: number): string {
  if (n < 1024 * 1024) return `${Math.max(1, Math.round(n / 1024))} KB`;
  return `${(n / 1024 / 1024).toFixed(1)} MB`;
}
