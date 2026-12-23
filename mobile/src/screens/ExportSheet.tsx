import React, { useEffect, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Button, Segmented } from '../components/ui';
import { colors, radius } from '../theme';
import type { ExportFormat, ExportSettings, PaperSize, Quality } from '../types';

export interface ExportResult { fileName: string; size: number; pages: number; format: ExportFormat }

const FORMATS: ReadonlyArray<{ value: ExportFormat; label: string }> = [
  { value: 'pdf', label: 'PDF' }, { value: 'hwpx', label: '한글 HWPX' }, { value: 'hwp', label: '한글 HWP' },
];
const SIZES: ReadonlyArray<{ value: PaperSize; label: string }> = [
  { value: 'a4', label: 'A4' }, { value: 'letter', label: 'Letter' }, { value: 'fit', label: '이미지 크기' },
];
const QUALITIES: ReadonlyArray<{ value: Quality; label: string }> = [
  { value: 'small', label: '작게' }, { value: 'normal', label: '보통' }, { value: 'high', label: '선명' },
];
const MARGINS: ReadonlyArray<{ value: 'on' | 'off'; label: string }> = [{ value: 'on', label: '있음' }, { value: 'off', label: '없음' }];

export function ExportSheet({ visible, pageCount, docName, initial, progress, result, error, onCreate, onShare, onPreview, onNew, onClose }: {
  visible: boolean; pageCount: number; docName: string; initial: Partial<ExportSettings>; progress: { done: number; total: number } | null; result: ExportResult | null; error: string | null;
  onCreate: (s: ExportSettings) => void; onShare: () => void; onPreview: () => void; onNew: () => void; onClose: () => void;
}) {
  const [name, setName] = useState('');
  const [format, setFormat] = useState<ExportFormat>('pdf');
  const [size, setSize] = useState<PaperSize>('a4');
  const [margin, setMargin] = useState(true);
  const [quality, setQuality] = useState<Quality>('normal');
  // start from what was used for this document last time
  useEffect(() => {
    if (!visible) return;
    setName(docName);
    setFormat(initial.format ?? 'pdf');
    setSize(initial.size ?? 'a4');
    setMargin(initial.margin ?? true);
    setQuality(initial.quality ?? 'normal');
  }, [visible]);
  const working = progress !== null;

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={working ? undefined : onClose}>
      <View style={styles.backdrop}>
        <Pressable style={{ flex: 1, minHeight: 56 }} onPress={working ? undefined : onClose} accessibilityLabel="닫기" />
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.shrink}>
          <View style={styles.sheet}>
            <View style={styles.grab} />
            {result ? (
              <View style={{ alignItems: 'center', gap: 10 }}>
                <View style={styles.check}><Text style={styles.checkText}>✓</Text></View>
                <Text style={styles.title}>파일이 만들어졌어요</Text>
                <Text style={styles.sub} numberOfLines={2}>{result.fileName}</Text>
                <Text style={styles.sub}>{result.pages}페이지 · {formatMb(result.size)}</Text>
                <Button big label="공유 / 파일에 저장" onPress={onShare} style={styles.full} />
                {result.format === 'pdf' && <Button variant="secondary" label="미리보기" onPress={onPreview} style={styles.full} />}
                <Button variant="ghost" label="처음으로" onPress={onNew} style={styles.full} />
                <Button variant="ghost" label="계속 편집" onPress={onClose} style={styles.full} />
              </View>
            ) : (
              <View style={styles.shrink}>
                <Text style={styles.title}>파일로 저장</Text>
                {/* only the options scroll, so the save button stays visible on small phones */}
                <ScrollView style={styles.options} keyboardShouldPersistTaps="handled" alwaysBounceVertical={false}>
                <Text style={styles.label}>형식</Text>
                <Segmented value={format} options={FORMATS} onChange={setFormat} />
                {format !== 'pdf' && <Text style={styles.note}>스캔한 쪽이 그림으로 들어가요. 글자를 바로 고칠 수는 없어요.</Text>}
                <Text style={styles.label}>파일 이름</Text>
                <TextInput value={name} onChangeText={setName} editable={!working} maxLength={80} style={styles.input} selectTextOnFocus
                  placeholder="파일 이름" placeholderTextColor={colors.sub} returnKeyType="done" accessibilityLabel="파일 이름" />
                <Text style={styles.label}>용지</Text>
                <Segmented value={size} options={SIZES} onChange={setSize} />
                <Text style={styles.label}>여백</Text>
                <Segmented value={margin ? 'on' : 'off'} options={MARGINS} onChange={(v) => setMargin(v === 'on')} />
                <Text style={styles.label}>화질</Text>
                <Segmented value={quality} options={QUALITIES} onChange={setQuality} />
                <Text style={styles.free}>모든 기능이 무료예요 · 워터마크와 페이지 제한이 없어요</Text>
                </ScrollView>
                {error ? <Text style={styles.error}>{error}</Text> : null}
                {working ? (
                  <View style={styles.progress}>
                    <ActivityIndicator color={colors.accent} />
                    <Text style={styles.progressText}>{progress.done < progress.total ? `페이지 처리 중… ${progress.done + 1}/${progress.total}` : '파일 만드는 중…'}</Text>
                  </View>
                ) : (
                  <Button big label={`저장하기 (${pageCount}장)`} onPress={() => onCreate({ format, name, size, margin, quality })} style={{ marginTop: 14 }} />
                )}
              </View>
            )}
          </View>
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );
}

const formatMb = (n: number) => (n < 1024 * 1024 ? `${Math.max(1, Math.round(n / 1024))} KB` : `${(n / 1024 / 1024).toFixed(1)} MB`);

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: colors.overlay },
  sheet: { backgroundColor: colors.surface, borderTopLeftRadius: 26, borderTopRightRadius: 26, padding: 22, paddingBottom: 36, flexShrink: 1 },
  shrink: { flexShrink: 1 },
  options: { flexGrow: 0, flexShrink: 1 },
  grab: { alignSelf: 'center', width: 44, height: 5, borderRadius: 3, backgroundColor: colors.border, marginBottom: 14 },
  title: { fontSize: 24, fontWeight: '800', color: colors.text, marginBottom: 6 },
  label: { marginTop: 14, marginBottom: 6, fontSize: 13, fontWeight: '800', color: colors.sub },
  input: { minHeight: 50, borderRadius: radius.md - 2, borderWidth: 1.5, borderColor: colors.border, backgroundColor: colors.bg, paddingHorizontal: 14, fontSize: 17, color: colors.text },
  note: { marginTop: 8, fontSize: 13, color: colors.sub },
  free: { marginTop: 16, color: colors.accentPress, fontWeight: '700', fontSize: 13 },
  error: { marginTop: 10, color: colors.danger, fontWeight: '700' },
  progress: { marginTop: 18, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, minHeight: 58 },
  progressText: { fontSize: 16, fontWeight: '700', color: colors.text },
  check: { width: 64, height: 64, borderRadius: 32, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center' },
  checkText: { color: '#fff', fontSize: 34, fontWeight: '800' },
  sub: { fontSize: 15, color: colors.sub, textAlign: 'center' },
  full: { alignSelf: 'stretch' },
});
