import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';
import * as Sharing from 'expo-sharing';
import { File, Paths } from 'expo-file-system';
import { isHwpName } from './shared/hwp';
import type { ExportFormat } from './types';

export interface Photo { uri: string; width: number; height: number }

export async function pickPhotos(): Promise<Photo[]> {
  const res = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsMultipleSelection: true,
    quality: 1,
    orderedSelection: true,
  });
  if (res.canceled) return [];
  return res.assets.map((a) => ({ uri: a.uri, width: a.width, height: a.height }));
}

/** iOS has no built-in type for .hwp/.hwpx, so every file is selectable and the extension is checked here. */
export async function pickHwp(): Promise<{ name: string; base64: string } | null> {
  const res = await DocumentPicker.getDocumentAsync({ type: '*/*', copyToCacheDirectory: true });
  if (res.canceled) return null;
  const { name, uri } = res.assets[0];
  if (!isHwpName(name)) throw new Error('한글 파일(hwp, hwpx)만 열 수 있어요');
  return { name: name.replace(/\.hwpx?$/i, ''), base64: await new File(uri).base64() };
}

export async function saveToCache(name: string, bytes: Uint8Array): Promise<File> {
  const file = new File(Paths.cache, name);
  file.create({ overwrite: true });
  await file.write(bytes);
  return file;
}

const TYPES: Record<ExportFormat, { mimeType: string; UTI: string }> = {
  pdf: { mimeType: 'application/pdf', UTI: 'com.adobe.pdf' },
  hwpx: { mimeType: 'application/vnd.hancom.hwpx', UTI: 'public.data' },
  hwp: { mimeType: 'application/vnd.hancom.hwp', UTI: 'public.data' },
};

/** Opens the iOS share sheet ("Save to Files", AirDrop, Mail, Messages…). */
export async function shareFile(file: File, format: ExportFormat) {
  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(file.uri, { ...TYPES[format], dialogTitle: '스캔 파일 저장·공유' });
  }
}
