import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, StyleSheet, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import type { File } from 'expo-file-system';
import { exportDoc } from './src/export';
import { pickHwp, pickPhotos, saveToCache, shareFile, type Photo } from './src/files';
import { HwpHost, type HwpHandle } from './src/HwpHost';
import { addJpeg, addPhoto, deletePageFile, listDocs, newId, pruneUnfinished, removeDoc, saveDoc, type SavedDoc } from './src/library';
import type { FilterId } from './src/shared/filters';
import { defaultName } from './src/shared/pdf';
import { CameraScreen } from './src/screens/CameraScreen';
import { EditScreen } from './src/screens/EditScreen';
import { ExportSheet, type ExportResult } from './src/screens/ExportSheet';
import { HomeScreen } from './src/screens/HomeScreen';
import { PagesScreen } from './src/screens/PagesScreen';
import { colors, radius } from './src/theme';
import type { ExportSettings, ScanPage } from './src/types';

type Screen = 'home' | 'camera' | 'pages' | 'edit';
type Doc = Omit<SavedDoc, 'updatedAt'>;

const blankDoc = (): Doc => ({ id: newId(), name: defaultName(), pages: [], settings: {} });
const message = (e: unknown) => (e instanceof Error ? e.message : String(e));

export default function App() {
  const [screen, setScreen] = useState<Screen>('home');
  const [doc, setDoc] = useState<Doc>(blankDoc);
  const [recents, setRecents] = useState<SavedDoc[]>([]);
  const [editIndex, setEditIndex] = useState(0);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [result, setResult] = useState<ExportResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [outFile, setOutFile] = useState<File | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const hwp = useRef<HwpHandle>(null);
  const saved = useRef<Doc | null>(null); // last state known to be on disk
  const { pages } = doc;

  const refresh = useCallback(() => listDocs().then(setRecents).catch(() => {}), []);
  useEffect(() => {
    try { pruneUnfinished(); } catch { /* leftovers are harmless */ }
    refresh();
  }, [refresh]);

  // Autosave: every change to a document that has pages is written right away.
  useEffect(() => {
    if (!doc.pages.length || saved.current === doc) return;
    saved.current = doc;
    saveDoc(doc).catch((e) => Alert.alert('자동 저장을 못 했어요', message(e)));
  }, [doc]);

  const setPages = (fn: (ps: ScanPage[]) => ScanPage[]) => setDoc((d) => ({ ...d, pages: fn(d.pages) }));

  const addPhotos = async (photos: Photo[]) => {
    for (const p of photos) {
      const page = await addPhoto(doc.id, p.uri, p.width, p.height);
      setPages((ps) => [...ps, page]);
    }
  };

  const importPhotos = async () => {
    try {
      const photos = await pickPhotos();
      if (!photos.length) return;
      setBusy('사진을 가져오는 중…');
      await addPhotos(photos);
      setScreen('pages');
    } catch (e) { Alert.alert('사진을 가져오지 못했어요', message(e)); } finally { setBusy(null); }
  };

  const importHwp = async () => {
    const added: ScanPage[] = [];
    try {
      const picked = await pickHwp();
      if (!picked || !hwp.current) return;
      setBusy('한글 문서를 여는 중…');
      await hwp.current.render(picked.base64, async (p) => {
        added.push(await addJpeg(doc.id, p.base64, p.width, p.height));
        setBusy(`한글 문서를 여는 중… ${p.index + 1}/${p.total}쪽`);
      });
      setDoc((d) => ({ ...d, name: d.pages.length ? d.name : picked.name, pages: [...d.pages, ...added] }));
      setScreen('pages');
    } catch (e) {
      added.forEach(deletePageFile); // all pages or none
      Alert.alert('한글 문서를 열지 못했어요', message(e));
    } finally { setBusy(null); }
  };

  const update = (id: string, patch: Partial<ScanPage>) => setPages((ps) => ps.map((p) => (p.id === id ? { ...p, ...patch } : p)));
  const updateAll = (filter: FilterId) => setPages((ps) => ps.map((p) => ({ ...p, filter })));
  const move = (from: number, to: number) => {
    setPages((ps) => { const n = [...ps]; const [x] = n.splice(from, 1); n.splice(to, 0, x); return n; });
    setEditIndex(to);
  };

  /** The document is already saved, so leaving never loses anything. */
  const goHome = () => {
    setDoc(blankDoc()); setResult(null); setOutFile(null); setSheetOpen(false); setScreen('home');
    refresh();
  };

  const remove = async (id: string) => {
    const next = pages.filter((p) => p.id !== id);
    const gone = pages.find((p) => p.id === id);
    try {
      if (!next.length) { await removeDoc(doc.id); goHome(); return; }
      setPages(() => next);
      setEditIndex((i) => Math.min(i, next.length - 1));
      if (gone) deletePageFile(gone);
    } catch (e) { Alert.alert('삭제하지 못했어요', message(e)); }
  };

  const openDoc = (d: SavedDoc) => {
    const { updatedAt: _unused, ...rest } = d;
    saved.current = rest; // opening alone is not an edit
    setDoc(rest); setScreen('pages');
  };
  const deleteDoc = async (d: SavedDoc) => {
    try { await removeDoc(d.id); } catch (e) { Alert.alert('삭제하지 못했어요', message(e)); }
    refresh();
  };

  const create = async (settings: ExportSettings) => {
    setError(null); setProgress({ done: 0, total: pages.length });
    const name = settings.name.trim() || defaultName();
    setDoc((d) => ({ ...d, name, settings }));
    try {
      const { bytes, fileName } = await exportDoc(hwp.current, pages, { ...settings, name }, (done, total) => setProgress({ done, total }));
      setOutFile(await saveToCache(fileName, bytes));
      setResult({ fileName, size: bytes.length, pages: pages.length, format: settings.format });
    } catch (e) {
      setError(`파일을 만들지 못했어요. ${message(e)}`);
    } finally { setProgress(null); }
  };

  return (
    <SafeAreaProvider>
      <View style={styles.root}>
        <StatusBar style={screen === 'camera' ? 'light' : 'dark'} />
        {screen === 'home' && (
          <HomeScreen recents={recents} onScan={() => setScreen('camera')} onImport={importPhotos} onImportHwp={importHwp} onOpen={openDoc} onDelete={deleteDoc} />
        )}
        {screen === 'camera' && (
          <CameraScreen
            shots={pages}
            onShot={(p) => addPhotos([p]).catch((e) => Alert.alert('사진을 저장하지 못했어요', message(e)))}
            onDone={() => setScreen('pages')}
            onClose={() => setScreen(pages.length ? 'pages' : 'home')}
            onImport={importPhotos}
          />
        )}
        {screen === 'pages' && (
          <PagesScreen
            pages={pages}
            name={doc.name}
            onOpen={(i) => { setEditIndex(i); setScreen('edit'); }}
            onAddCamera={() => setScreen('camera')}
            onAddPhotos={importPhotos}
            onAddHwp={importHwp}
            onExport={() => { setResult(null); setError(null); setSheetOpen(true); }}
            onBack={goHome}
          />
        )}
        {screen === 'edit' && (
          <EditScreen
            pages={pages} index={editIndex} onIndex={setEditIndex}
            onChange={update} onChangeAll={updateAll} onMove={move} onDelete={remove}
            onBack={() => setScreen('pages')}
          />
        )}
        <ExportSheet
          visible={sheetOpen} pageCount={pages.length} docName={doc.name} initial={doc.settings} progress={progress} result={result} error={error}
          onCreate={create}
          onShare={() => { if (outFile && result) shareFile(outFile, result.format).catch(() => Alert.alert('공유 창을 열지 못했어요')); }}
          onPreview={() => { outFile?.preview(); }}
          onNew={goHome}
          onClose={() => setSheetOpen(false)}
        />
        <HwpHost ref={hwp} />
        {busy && (
          <View style={styles.busy} accessibilityLiveRegion="polite">
            <View style={styles.busyBox}><ActivityIndicator color={colors.accent} /><Text style={styles.busyText}>{busy}</Text></View>
          </View>
        )}
      </View>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  busy: { ...StyleSheet.absoluteFill, backgroundColor: colors.overlay, alignItems: 'center', justifyContent: 'center' },
  busyBox: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.surface, borderRadius: radius.lg, paddingVertical: 20, paddingHorizontal: 24 },
  busyText: { fontSize: 16, fontWeight: '700', color: colors.text },
});
