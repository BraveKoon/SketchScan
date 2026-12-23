import React from 'react';
import { FlatList, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button } from '../components/ui';
import { PageImage } from '../components/PageImage';
import { colors, radius, shadow } from '../theme';
import type { ScanPage } from '../types';

export function PagesScreen({ pages, name, onOpen, onAddCamera, onAddPhotos, onAddHwp, onExport, onBack }: {
  pages: ScanPage[]; name: string; onOpen: (index: number) => void; onAddCamera: () => void; onAddPhotos: () => void; onAddHwp: () => void; onExport: () => void; onBack: () => void;
}) {
  const { width } = useWindowDimensions();
  const gap = 12, pad = 20;
  const tileW = (width - pad * 2 - gap) / 2;
  const imgW = tileW - 16, imgH = imgW * 1.32;

  return (
    <SafeAreaView style={styles.root}>
      <View style={styles.header}>
        <Pressable accessibilityRole="button" accessibilityLabel="뒤로" onPress={onBack} hitSlop={10}><Text style={styles.back}>‹ 뒤로</Text></Pressable>
        <Text style={styles.count}>{pages.length}장</Text>
      </View>
      <Text style={styles.name} numberOfLines={1}>{name}</Text>
      <Text style={styles.tip}>자동 저장돼요 · 페이지를 누르면 편집할 수 있어요</Text>
      <FlatList
        data={pages}
        keyExtractor={(p) => p.id}
        numColumns={2}
        columnWrapperStyle={{ gap, paddingHorizontal: pad }}
        contentContainerStyle={{ gap, paddingBottom: 140 }}
        renderItem={({ item, index }) => (
          <Pressable accessibilityRole="button" accessibilityLabel={`${index + 1}페이지 편집`} onPress={() => onOpen(index)}
            style={({ pressed }) => [styles.tile, { width: tileW, opacity: pressed ? 0.85 : 1 }]}>
            <View style={styles.thumb}><PageImage page={item} width={imgW} height={imgH} /></View>
            <View style={styles.num}><Text style={styles.numText}>{index + 1}</Text></View>
          </Pressable>
        )}
      />
      <View style={styles.bar}>
        <View style={styles.barRow}>
          <Button variant="secondary" label="＋ 촬영" onPress={onAddCamera} style={{ flex: 1 }} />
          <Button variant="secondary" label="＋ 앨범" onPress={onAddPhotos} style={{ flex: 1 }} />
          <Button variant="secondary" label="＋ 한글" onPress={onAddHwp} style={{ flex: 1 }} />
        </View>
        <Button big label={`파일로 저장 (${pages.length}장)`} onPress={onExport} />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, paddingTop: 20, paddingBottom: 10 },
  back: { fontSize: 17, fontWeight: '700', color: colors.accentPress },
  count: { fontSize: 15, fontWeight: '700', color: colors.sub },
  name: { paddingHorizontal: 20, fontSize: 26, fontWeight: '800', color: colors.text },
  tip: { paddingHorizontal: 20, paddingTop: 4, paddingBottom: 14, color: colors.sub, fontSize: 15 },
  tile: { backgroundColor: colors.surface, borderRadius: radius.lg, padding: 8, borderWidth: 1, borderColor: colors.border, ...shadow },
  thumb: { borderRadius: radius.md, overflow: 'hidden', backgroundColor: colors.sunken },
  num: { position: 'absolute', top: 12, left: 12, minWidth: 26, height: 26, paddingHorizontal: 7, borderRadius: 13, backgroundColor: colors.text, alignItems: 'center', justifyContent: 'center' },
  numText: { color: '#fff', fontWeight: '800', fontSize: 13 },
  bar: { position: 'absolute', left: 0, right: 0, bottom: 0, padding: 20, paddingTop: 14, paddingBottom: 26, gap: 12, backgroundColor: colors.bg, borderTopWidth: 1, borderTopColor: colors.border },
  barRow: { flexDirection: 'row', gap: 12 },
});
