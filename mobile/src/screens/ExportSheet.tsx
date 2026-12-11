import React, { useEffect, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Modal, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Button, Segmented } from '../components/ui';
import { defaultName } from '../shared/pdf';
import { colors, radius } from '../theme';
import type { ExportSettings, PaperSize, Quality } from '../types';

export interface ExportResult { fileName: string; size: number; pages: number }

const SIZES: ReadonlyArray<{ value: PaperSize; label: string }> = [
  { value: 'a4', label: 'A4' }, { value: 'letter', label: 'Letter' }, { value: 'fit', label: '이미지 크기' },
];
const QUALITIES: ReadonlyArray<{ value: Quality; label: string }> = [
  { value: 'small', label: '작게' }, { value: 'normal', label: '보통' }, { value: 'high', label: '선명' },
];
const MARGINS: ReadonlyArray<{ value: 'on' | 'off'; label: string }> = [{ value: 'on', label: '있음' }, { value: 'off', label: '없음' }];

export function ExportSheet({ visible, pageCount, progress, result, error, onCreate, onShare, onPreview, onNew, onClose }: {
  visible: boolean; pageCount: number; progress: { done: number; total: number } | null; result: ExportResult | null; error: string | null;
  onCreate: (s: ExportSettings) => void; onShare: () => void; onPreview: () => void; onNew: () => void; onClose: () => void;
}) {
  const [name, setName] = useState('');
  const [size, setSize] = useState<PaperSize>('a4');
  const [margin, setMargin] = useState(true);
  const [quality, setQuality] = useState<Quality>('normal');
  useEffect(() => { if (visible && !result) setName(defaultName()); }, [visible, result]);
  const working = progress !== null;

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={working ? undefined : onClose}>
      <View style={styles.backdrop}>
        <Pressable style={{ flex: 1 }} onPress={working ? undefined : onClose} accessibilityLabel="닫기" />
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <View style={styles.sheet}>
            <View style={styles.grab} />
            {result ? (
              <View style={{ alignItems: 'center', gap: 10 }}>
                <View style={styles.check}><Text style={styles.checkText}>✓</Text></View>
                <Text style={styles.title}>PDF가 만들어졌어요</Text>
                <Text style={styles.sub} numberOfLines={2}>{result.fileName}</Text>
                <Text style={styles.sub}>{result.pages}페이지 · {formatMb(result.size)}</Text>
                <Button big label="공유 / 파일에 저장" onPress={onShare} style={styles.full} />
                <Button variant="secondary" label="미리보기" onPress={onPreview} style={styles.full} />
                <Button variant="ghost" label="새 스캔 시작" onPress={onNew} style={styles.full} />
                <Button variant="ghost" label="계속 편집" onPress={onClose} style={styles.full} />
              </View>
            ) : (
              <View>
                <Text style={styles.title}>PDF 만들기</Text>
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
                {error ? <Text style={styles.error}>{error}</Text> : null}
                {working ? (
                  <View style={styles.progress}>
                    <ActivityIndicator color={colors.accent} />
                    <Text style={styles.progressText}>페이지 처리 중… {Math.min(progress.done + 1, progress.total)}/{progress.total}</Text>
                  </View>
                ) : (
                  <Button big label={`PDF 만들기 (${pageCount}장)`} onPress={() => onCreate({ name, size, margin, quality })} style={{ marginTop: 14 }} />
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
  sheet: { backgroundColor: colors.surface, borderTopLeftRadius: 26, borderTopRightRadius: 26, padding: 22, paddingBottom: 36, maxHeight: '92%' },
  grab: { alignSelf: 'center', width: 44, height: 5, borderRadius: 3, backgroundColor: colors.border, marginBottom: 14 },
  title: { fontSize: 24, fontWeight: '800', color: colors.text, marginBottom: 6 },
  label: { marginTop: 14, marginBottom: 6, fontSize: 13, fontWeight: '800', color: colors.sub },
  input: { minHeight: 50, borderRadius: radius.md - 2, borderWidth: 1.5, borderColor: colors.border, backgroundColor: colors.bg, paddingHorizontal: 14, fontSize: 17, color: colors.text },
  free: { marginTop: 16, color: colors.accentPress, fontWeight: '700', fontSize: 13 },
  error: { marginTop: 10, color: colors.danger, fontWeight: '700' },
  progress: { marginTop: 18, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, minHeight: 58 },
  progressText: { fontSize: 16, fontWeight: '700', color: colors.text },
  check: { width: 64, height: 64, borderRadius: 32, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center' },
  checkText: { color: '#fff', fontSize: 34, fontWeight: '800' },
  sub: { fontSize: 15, color: colors.sub, textAlign: 'center' },
  full: { alignSelf: 'stretch' },
});
