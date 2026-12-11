import React, { useCallback, useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import type { File } from 'expo-file-system';
import { exportPdf } from './src/export';
import { pickPhotos, saveToCache, shareFile } from './src/files';
import type { FilterId } from './src/shared/filters';
import { CameraScreen } from './src/screens/CameraScreen';
import { EditScreen } from './src/screens/EditScreen';
import { ExportSheet, type ExportResult } from './src/screens/ExportSheet';
import { HomeScreen } from './src/screens/HomeScreen';
import { PagesScreen } from './src/screens/PagesScreen';
import { colors } from './src/theme';
import type { ExportSettings, ScanPage } from './src/types';

type Screen = 'home' | 'camera' | 'pages' | 'edit';

export default function App() {
  const [screen, setScreen] = useState<Screen>('home');
  const [pages, setPages] = useState<ScanPage[]>([]);
  const [editIndex, setEditIndex] = useState(0);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [result, setResult] = useState<ExportResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pdfFile, setPdfFile] = useState<File | null>(null);

  const addPages = useCallback((added: ScanPage[]) => setPages((p) => [...p, ...added]), []);

  const importPhotos = useCallback(async () => {
    const added = await pickPhotos();
    if (added.length) { addPages(added); setScreen('pages'); }
  }, [addPages]);

  const update = (id: string, patch: Partial<ScanPage>) => setPages((ps) => ps.map((p) => (p.id === id ? { ...p, ...patch } : p)));
  const updateAll = (filter: FilterId) => setPages((ps) => ps.map((p) => ({ ...p, filter })));
  const move = (from: number, to: number) => {
    setPages((ps) => { const n = [...ps]; const [x] = n.splice(from, 1); n.splice(to, 0, x); return n; });
    setEditIndex(to);
  };
  const remove = (id: string) => {
    const next = pages.filter((p) => p.id !== id);
    setPages(next);
    if (!next.length) setScreen('home');
    else { setEditIndex((i) => Math.min(i, next.length - 1)); }
  };

  const reset = () => { setPages([]); setResult(null); setPdfFile(null); setSheetOpen(false); setScreen('home'); };

  const leaveToHome = () => {
    if (!pages.length) return setScreen('home');
    Alert.alert('처음으로 돌아갈까요?', `스캔한 ${pages.length}장이 사라져요.`, [
      { text: '계속 편집', style: 'cancel' },
      { text: '나가기', style: 'destructive', onPress: reset },
    ]);
  };

  const create = async (settings: ExportSettings) => {
    setError(null); setProgress({ done: 0, total: pages.length });
    try {
      const { bytes, fileName } = await exportPdf(pages, settings, (done, total) => setProgress({ done, total }));
      const file = saveToCache(fileName, bytes);
      setPdfFile(file);
      setResult({ fileName, size: bytes.length, pages: pages.length });
    } catch (e) {
      setError(`PDF를 만들지 못했어요. ${e instanceof Error ? e.message : ''}`.trim());
    } finally { setProgress(null); }
  };

  return (
    <SafeAreaProvider>
      <View style={styles.root}>
        <StatusBar style={screen === 'camera' ? 'light' : 'dark'} />
        {screen === 'home' && <HomeScreen onScan={() => setScreen('camera')} onImport={importPhotos} />}
        {screen === 'camera' && (
          <CameraScreen
            shots={pages}
            onShot={(p) => addPages([p])}
            onDone={() => setScreen('pages')}
            onClose={() => setScreen(pages.length ? 'pages' : 'home')}
            onImport={importPhotos}
          />
        )}
        {screen === 'pages' && (
          <PagesScreen
            pages={pages}
            onOpen={(i) => { setEditIndex(i); setScreen('edit'); }}
            onAddCamera={() => setScreen('camera')}
            onAddPhotos={importPhotos}
            onExport={() => { setResult(null); setError(null); setSheetOpen(true); }}
            onBack={leaveToHome}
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
          visible={sheetOpen} pageCount={pages.length} progress={progress} result={result} error={error}
          onCreate={create}
          onShare={() => { if (pdfFile) shareFile(pdfFile).catch(() => setError('공유 창을 열지 못했어요')); }}
          onPreview={() => { pdfFile?.preview(); }}
          onNew={reset}
          onClose={() => setSheetOpen(false)}
        />
      </View>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({ root: { flex: 1, backgroundColor: colors.bg } });
