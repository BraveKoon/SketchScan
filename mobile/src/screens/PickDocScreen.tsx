import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Empty, RecentRow, type RecentActions } from '../components/Cards';
import { Button } from '../components/ui';
import type { SavedDoc } from '../library';
import type { Tool } from '../tools';
import { colors } from '../theme';

/** A tool that works on a document was started without one: choose it here. */
export function PickDocScreen({ tool, recent, onBack, onScan, onPhotos, ...actions }: {
  tool: Tool; recent: SavedDoc[]; onBack: () => void; onScan: () => void; onPhotos: () => void;
} & RecentActions) {
  return (
    <SafeAreaView style={s.root}>
      <ScrollView contentContainerStyle={s.wrap}>
        <Pressable accessibilityRole="button" onPress={onBack} hitSlop={10}><Text style={s.back}>‹ 뒤로</Text></Pressable>
        <Text style={s.title}>{tool.title}</Text>
        <Text style={s.desc}>{tool.desc}</Text>
        <Button big variant="secondary" label="📷  새로 스캔하기" onPress={onScan} />
        <Button big variant="secondary" label="🖼️  사진 가져오기" onPress={onPhotos} />
        <Text style={s.h}>또는 작업하던 문서 고르기</Text>
        <View>
          {recent.length === 0 ? <Empty text="아직 작업한 문서가 없어요." /> : recent.map((r) => <RecentRow key={r.id} doc={r} {...actions} />)}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  wrap: { padding: 20, gap: 12, paddingBottom: 36 },
  back: { color: colors.accentPress, fontSize: 17, fontWeight: '700' },
  title: { fontSize: 26, fontWeight: '800', color: colors.text },
  desc: { fontSize: 15, color: colors.sub, marginBottom: 4 },
  h: { fontSize: 14, fontWeight: '800', color: colors.sub, marginTop: 14 },
});
