import { Directory, File, Paths } from 'expo-file-system';
import type { ExportSettings, ScanPage } from './types';

/**
 * Recent documents, autosaved under <Documents>/scans/<docId>/ (doc.json + one image per page).
 * Only file *names* are stored: iOS changes the absolute container path on every app update.
 */
export interface SavedDoc { id: string; name: string; updatedAt: number; pages: ScanPage[]; settings: Partial<ExportSettings> }

const root = () => new Directory(Paths.document, 'scans');
const docDir = (id: string) => new Directory(root(), id);
const fileName = (uri: string) => decodeURIComponent(uri.split('/').pop() ?? '');

let counter = 0;
export const newId = () => `${Date.now().toString(36)}-${(counter++).toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

function ensureDir(id: string): Directory {
  const dir = docDir(id);
  if (!dir.exists) dir.create({ intermediates: true, idempotent: true });
  return dir;
}

function makePage(file: File, id: string, width: number, height: number): ScanPage {
  return { id, uri: file.uri, width, height, rotation: 0, filter: 'original' };
}

/** Copies a temporary photo (camera/album cache, which iOS may purge) into the document. */
export async function addPhoto(docId: string, uri: string, width: number, height: number): Promise<ScanPage> {
  const id = newId();
  const ext = /\.(jpe?g|png|heic|heif|webp)$/i.exec(uri)?.[0].toLowerCase() ?? '.jpg';
  const file = new File(ensureDir(docId), `${id}${ext}`);
  await new File(uri).copy(file);
  return makePage(file, id, width, height);
}

export async function addJpeg(docId: string, base64: string, width: number, height: number): Promise<ScanPage> {
  const id = newId();
  const file = new File(ensureDir(docId), `${id}.jpg`);
  file.create({ overwrite: true });
  await file.write(base64, { encoding: 'base64' });
  return makePage(file, id, width, height);
}

export function deletePageFile(page: ScanPage) {
  const f = new File(page.uri);
  if (f.exists) f.delete();
}

// Saves run strictly one after another so an older state can never overwrite a newer one.
let queue: Promise<void> = Promise.resolve();
export function saveDoc(doc: Omit<SavedDoc, 'updatedAt'>): Promise<void> {
  const json = JSON.stringify({
    version: 1, name: doc.name, updatedAt: Date.now(), settings: doc.settings,
    pages: doc.pages.map(({ uri, ...p }) => ({ ...p, file: fileName(uri) })),
  });
  const next = queue.then(async () => {
    const dir = docDir(doc.id);
    if (!dir.exists) return; // deleted meanwhile
    const tmp = new File(dir, 'doc.json.tmp');
    tmp.create({ overwrite: true });
    await tmp.write(json);
    await tmp.move(new File(dir, 'doc.json'), { overwrite: true }); // never leaves a half-written doc.json
  });
  queue = next.catch(() => {});
  return next;
}

async function readDoc(dir: Directory): Promise<SavedDoc | null> {
  try {
    const raw = JSON.parse(await new File(dir, 'doc.json').text());
    const pages: ScanPage[] = raw.pages
      .map(({ file, ...p }: { file: string } & Omit<ScanPage, 'uri'>) => ({ ...p, uri: new File(dir, file).uri }))
      .filter((p: ScanPage) => new File(p.uri).exists);
    if (!pages.length) return null;
    return { id: fileName(dir.uri.replace(/\/$/, '')), name: raw.name, updatedAt: raw.updatedAt, settings: raw.settings ?? {}, pages };
  } catch { return null; }
}

/** Every saved document, most recently edited first. */
export async function listDocs(): Promise<SavedDoc[]> {
  await queue;
  const dir = root();
  if (!dir.exists) return [];
  const docs = await Promise.all(dir.list().filter((d): d is Directory => d instanceof Directory).map(readDoc));
  return docs.filter((d): d is SavedDoc => d !== null).sort((a, b) => b.updatedAt - a.updatedAt);
}

export async function removeDoc(id: string): Promise<void> {
  await queue;
  const dir = docDir(id);
  if (dir.exists) dir.delete();
}

/** Drops folders that never got a doc.json (an import that failed or was cut off). Call once at launch. */
export function pruneUnfinished() {
  const dir = root();
  if (!dir.exists) return;
  for (const d of dir.list()) {
    if (d instanceof Directory && !new File(d, 'doc.json').exists) d.delete();
  }
}
