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
import { TabBar, type TabId } from './src/components/TabBar';
import { CameraScreen } from './src/screens/CameraScreen';
import { ContinueScreen } from './src/screens/ContinueScreen';
import { EditScreen } from './src/screens/EditScreen';
import { ExportSheet, type ExportResult } from './src/screens/ExportSheet';
import { FilesScreen } from './src/screens/FilesScreen';
import { HomeScreen } from './src/screens/HomeScreen';
import { PagesScreen } from './src/screens/PagesScreen';
import { PickDocScreen } from './src/screens/PickDocScreen';
import { SearchScreen } from './src/screens/SearchScreen';
import { ToolsScreen } from './src/screens/ToolsScreen';
import { colors, radius } from './src/theme';
import type { Tool } from './src/tools';
import type { ExportFormat, ExportSettings, ScanPage } from './src/types';

type Screen = 'tabs' | 'pick' | 'continue' | 'camera' | 'pages' | 'edit';
type Doc = Omit<SavedDoc, 'updatedAt'>;

const blankDoc = (): Doc => ({ id: newId(), name: defaultName(), pages: [], settings: {} });
const message = (e: unknown) => (e instanceof Error ? e.message : String(e));

export default function App() {
  const [screen, setScreen] = useState<Screen>('tabs');
  const [tab, setTab] = useState<TabId>('home');
  const [picking, setPicking] = useState<Tool | null>(null); // tool waiting for a document
  const [resumed, setResumed] = useState<number | null>(null); // last-edit time when opened from the recent list
  const [doc, setDoc] = useState<Doc>(blankDoc);
  const [recents, setRecents] = useState<SavedDoc[]>([]);
  const [editIndex, setEditIndex] = useState(0);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [sheetFormat, setSheetFormat] = useState<ExportFormat>();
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

  /** Adds pages to `target`, making it the open document. */
  const append = (target: Doc, added: ScanPage[], name = target.name) =>
    setDoc((d) => { const base = d.id === target.id ? d : target; return { ...base, name: base.pages.length ? base.name : name, pages: [...base.pages, ...added] }; });

  const addPhotos = async (target: Doc, photos: Photo[]) => {
    for (const p of photos) append(target, [await addPhoto(target.id, p.uri, p.width, p.height)]);
  };

  const importPhotos = async (target: Doc) => {
    try {
      const photos = await pickPhotos();
      if (!photos.length) return;
      setBusy('사진을 가져오는 중…');
      await addPhotos(target, photos);
      setScreen('pages');
    } catch (e) { Alert.alert('사진을 가져오지 못했어요', message(e)); } finally { setBusy(null); }
  };

  const importHwp = async (target: Doc) => {
    const added: ScanPage[] = [];
    try {
      const picked = await pickHwp();
      if (!picked || !hwp.current) return;
      setBusy('한글 문서를 여는 중…');
      await hwp.current.render(picked.base64, async (p) => {
        added.push(await addJpeg(target.id, p.base64, p.width, p.height));
        setBusy(`한글 문서를 여는 중… ${p.index + 1}/${p.total}쪽`);
      });
      append(target, added, picked.name);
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
    setDoc(blankDoc()); setResult(null); setOutFile(null); setSheetOpen(false); setPicking(null); setResumed(null); setScreen('tabs');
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

  const openDoc = (d: SavedDoc): Doc => {
    const { updatedAt, ...rest } = d;
    saved.current = rest; // opening alone is not an edit
    setDoc(rest); setResumed(updatedAt);
    return rest;
  };
  const openSheet = (format?: ExportFormat) => { setSheetFormat(format); setResult(null); setError(null); setSheetOpen(true); };

  /** Runs a tool on `target`; tools that need a document ask for one when it is still empty. */
  const runTool = (t: Tool, target: Doc = doc) => {
    if (t.needsDoc && !target.pages.length) { setPicking(t); setScreen('pick'); return; }
    setPicking(null);
    if (t.id === 'scan') setScreen('camera');
    else if (t.id === 'photos') importPhotos(target);
    else if (t.id === 'hwp') importHwp(target);
    else if (t.format) { setScreen('continue'); openSheet(t.format); }
    else {
      if (t.filter) updateAll(t.filter);
      setScreen('pages');
    }
  };

  const preview = async (target: Doc) => {
    try {
      setBusy('미리보기를 만드는 중…');
      const settings: ExportSettings = { size: 'a4', margin: true, quality: 'normal', ...target.settings, name: target.name, format: 'pdf' };
      const { bytes, fileName } = await exportDoc(null, target.pages, settings, (done, total) => setBusy(`미리보기를 만드는 중… ${Math.min(done + 1, total)}/${total}`));
      await (await saveToCache(fileName, bytes)).preview();
    } catch (e) { Alert.alert('미리보기를 열지 못했어요', message(e)); } finally { setBusy(null); }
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

  const actions = {
    onContinue: (d: SavedDoc) => { openDoc(d); setScreen('continue'); },
    onPreview: (d: SavedDoc) => { preview(d); },
    onShare: (d: SavedDoc) => { openDoc(d); setScreen('continue'); openSheet(); },
    onDelete: deleteDoc,
  };

  return (
    <SafeAreaProvider>
      <View style={styles.root}>
        <StatusBar style={screen === 'camera' ? 'light' : 'dark'} />
        {screen === 'tabs' && (
          <>
            {tab === 'home' && <HomeScreen recent={recents} onOpen={runTool} {...actions} />}
            {tab === 'files' && <FilesScreen recent={recents} onRecent={() => setTab('home')} onPhotos={() => importPhotos(doc)} onHwp={() => importHwp(doc)} {...actions} />}
            {tab === 'search' && <SearchScreen recent={recents} onOpen={runTool} {...actions} />}
            {tab === 'tools' && <ToolsScreen onOpen={runTool} />}
            <TabBar tab={tab} onChange={setTab} />
          </>
        )}
        {screen === 'pick' && picking && (
          <PickDocScreen tool={picking} recent={recents} onBack={goHome} onScan={() => setScreen('camera')} onPhotos={() => importPhotos(doc)}
            {...actions} onContinue={(d) => runTool(picking, openDoc(d))} />
        )}
        {screen === 'continue' && (
          <ContinueScreen name={doc.name} pageCount={pages.length} updatedAt={resumed ?? Date.now()}
            onBack={goHome} onPreview={() => preview(doc)} onShare={() => openSheet()} onOpen={(t) => runTool(t)} />
        )}
        {screen === 'camera' && (
          <CameraScreen
            shots={pages}
            onShot={(p) => addPhotos(doc, [p]).catch((e) => Alert.alert('사진을 저장하지 못했어요', message(e)))}
            onDone={() => setScreen('pages')}
            onClose={() => { if (pages.length) setScreen('pages'); else goHome(); }}
            onImport={() => importPhotos(doc)}
          />
        )}
        {screen === 'pages' && (
          <PagesScreen
            pages={pages}
            name={doc.name}
            onOpen={(i) => { setEditIndex(i); setScreen('edit'); }}
            onAddCamera={() => setScreen('camera')}
            onAddPhotos={() => importPhotos(doc)}
            onAddHwp={() => importHwp(doc)}
            onExport={() => openSheet()}
            onBack={resumed === null ? goHome : () => setScreen('continue')}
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
          visible={sheetOpen} pageCount={pages.length} docName={doc.name} initial={sheetFormat ? { ...doc.settings, format: sheetFormat } : doc.settings} progress={progress} result={result} error={error}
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
