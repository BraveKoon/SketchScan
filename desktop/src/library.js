// Recent documents: every edit is autosaved so the user can close the app and carry on later.
// Layout: <root>/<docId>/doc.json, <docId>/<pageId>.img (original image bytes), <docId>/thumb.jpg
import { mkdir, readdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';

const ID = /^[A-Za-z0-9-]{1,64}$/;
const check = (id) => {
  if (typeof id !== 'string' || !ID.test(id)) throw new Error('잘못된 문서 ID예요');
  return id;
};

/** Write-then-rename, so a crash mid-write never leaves a half-written file. */
async function writeAtomic(file, data) {
  const tmp = `${file}.tmp`;
  await writeFile(tmp, data);
  await rename(tmp, file);
}

export function createLibrary(root) {
  const dir = (id) => path.join(root, check(id));
  const pageFile = (id, pageId) => path.join(dir(id), `${check(pageId)}.img`);
  const readDoc = async (id) => JSON.parse(await readFile(path.join(dir(id), 'doc.json'), 'utf8'));

  return {
    /** Every saved document, most recently edited first. Unreadable folders are skipped, not deleted. */
    async list() {
      const names = await readdir(root).catch(() => []);
      const docs = await Promise.all(names.filter((n) => ID.test(n)).map(async (id) => {
        try {
          const d = await readDoc(id);
          const thumb = await readFile(path.join(dir(id), 'thumb.jpg')).catch(() => null);
          return { id, name: d.name, updatedAt: d.updatedAt, pageCount: d.pages.length, thumb };
        } catch { return null; }
      }));
      return docs.filter(Boolean).sort((a, b) => b.updatedAt - a.updatedAt);
    },

    async load(id) {
      const doc = await readDoc(id);
      const pages = await Promise.all(doc.pages.map(async (p) => ({ ...p, bytes: await readFile(pageFile(id, p.id)).catch(() => null) })));
      return { ...doc, id, pages: pages.filter((p) => p.bytes), missing: pages.filter((p) => !p.bytes).length };
    },

    async savePage(id, pageId, bytes) {
      await mkdir(dir(id), { recursive: true });
      await writeAtomic(pageFile(id, pageId), bytes);
    },

    /** Saves page order/rotation/filter and settings, then drops images of deleted pages. */
    async saveDoc(id, { name, pages, settings, thumb }) {
      await mkdir(dir(id), { recursive: true });
      const doc = {
        version: 1, name: String(name), updatedAt: Date.now(), settings: settings ?? {},
        pages: pages.map((p) => ({ id: check(p.id), name: String(p.name), rotation: p.rotation, filter: p.filter })),
      };
      if (thumb) await writeAtomic(path.join(dir(id), 'thumb.jpg'), thumb);
      await writeAtomic(path.join(dir(id), 'doc.json'), JSON.stringify(doc));
      const keep = new Set(doc.pages.map((p) => `${p.id}.img`));
      for (const f of await readdir(dir(id))) {
        if (f.endsWith('.img') && !keep.has(f)) await rm(path.join(dir(id), f), { force: true });
      }
    },

    async remove(id) { await rm(dir(id), { recursive: true, force: true }); },
  };
}
