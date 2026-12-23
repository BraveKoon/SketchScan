import React from 'react';
import { Alert, ScrollView, StyleSheet, Text, View, Pressable, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, Chip } from '../components/ui';
import { PageImage } from '../components/PageImage';
import { FILTERS, type FilterId } from '../shared/filters';
import { colors, radius } from '../theme';
import type { Rotation, ScanPage } from '../types';

export function EditScreen({ pages, index, onIndex, onChange, onChangeAll, onMove, onDelete, onBack }: {
  pages: ScanPage[]; index: number; onIndex: (i: number) => void;
  onChange: (id: string, patch: Partial<ScanPage>) => void; onChangeAll: (filter: FilterId) => void;
  onMove: (from: number, to: number) => void; onDelete: (id: string) => void; onBack: () => void;
}) {
  const { width, height } = useWindowDimensions();
  const page = pages[index];
  if (!page) return null;
  const rotate = (d: 90 | -90) => onChange(page.id, { rotation: ((page.rotation + d + 360) % 360) as Rotation });
  const confirmDelete = () => Alert.alert('이 페이지를 삭제할까요?', `${index + 1}페이지가 목록에서 사라져요.`, [
    { text: '취소', style: 'cancel' },
    { text: '삭제', style: 'destructive', onPress: () => onDelete(page.id) },
  ]);
  const previewH = Math.min(height * 0.46, 460);

  return (
    <SafeAreaView style={styles.root}>
      <View style={styles.header}>
        <Pressable accessibilityRole="button" accessibilityLabel="완료" onPress={onBack} hitSlop={10}><Text style={styles.back}>‹ 완료</Text></Pressable>
        <Text style={styles.title}>{index + 1} / {pages.length}</Text>
        <View style={{ width: 60 }} />
      </View>

      <View style={styles.preview}>
        <PageImage page={page} width={width - 40} height={previewH} />
      </View>

      <ScrollView contentContainerStyle={styles.panel} bounces={false}>
        <View style={styles.row}>
          <Button variant="secondary" label="‹ 이전" disabled={index === 0} onPress={() => onIndex(index - 1)} style={styles.flex} />
          <Button variant="secondary" label="다음 ›" disabled={index === pages.length - 1} onPress={() => onIndex(index + 1)} style={styles.flex} />
        </View>

        <Text style={styles.label}>필터</Text>
        <View style={styles.chips}>
          {FILTERS.map((f) => <Chip key={f.id} label={f.label} selected={page.filter === f.id} onPress={() => onChange(page.id, { filter: f.id })} />)}
        </View>
        <Text style={styles.hint}>{FILTERS.find((f) => f.id === page.filter)?.hint} · 미리보기는 근사치이며 저장할 때 정확히 적용돼요</Text>
        <Button variant="ghost" label="이 필터를 모든 페이지에 적용" onPress={() => onChangeAll(page.filter)} />

        <Text style={styles.label}>편집</Text>
        <View style={styles.row}>
          <Button variant="secondary" label="↺ 왼쪽" onPress={() => rotate(-90)} style={styles.flex} />
          <Button variant="secondary" label="↻ 오른쪽" onPress={() => rotate(90)} style={styles.flex} />
        </View>
        <View style={styles.row}>
          <Button variant="secondary" label="← 앞으로" disabled={index === 0} onPress={() => onMove(index, index - 1)} style={styles.flex} />
          <Button variant="secondary" label="뒤로 →" disabled={index === pages.length - 1} onPress={() => onMove(index, index + 1)} style={styles.flex} />
        </View>
        <Button variant="danger" label="🗑 이 페이지 삭제" onPress={confirmDelete} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, paddingTop: 20, paddingBottom: 12 },
  back: { width: 60, fontSize: 17, fontWeight: '700', color: colors.accentPress },
  title: { fontSize: 17, fontWeight: '800', color: colors.text },
  preview: { marginHorizontal: 20, borderRadius: radius.lg, backgroundColor: colors.sunken, overflow: 'hidden', alignItems: 'center' },
  panel: { padding: 20, paddingBottom: 40, gap: 12 },
  row: { flexDirection: 'row', gap: 12 },
  flex: { flex: 1 },
  label: { marginTop: 6, fontSize: 13, fontWeight: '800', color: colors.sub },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  hint: { fontSize: 13, color: colors.sub },
});
