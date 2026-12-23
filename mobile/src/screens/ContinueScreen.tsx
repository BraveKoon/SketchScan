import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { formatWhen, ToolCard } from '../components/Cards';
import { Button } from '../components/ui';
import { TOOLS, type Tool } from '../tools';
import { colors } from '../theme';

// 'pages' first: going on where you left off is the most likely next step
const NEXT = [...TOOLS].sort((a, b) => Number(b.id === 'pages') - Number(a.id === 'pages'))
  .map((t) => (t.needsDoc ? t : { ...t, title: { scan: '촬영 추가', photos: '사진 추가', hwp: '한글 쪽 추가' }[t.id as 'scan' | 'photos' | 'hwp'], desc: '이 문서 뒤에 페이지를 덧붙입니다' }));

/** One recent document: look at it, share it, or go on with any tool. */
export function ContinueScreen({ name, pageCount, updatedAt, onBack, onPreview, onShare, onOpen }: {
  name: string; pageCount: number; updatedAt: number; onBack: () => void; onPreview: () => void; onShare: () => void; onOpen: (t: Tool) => void;
}) {
  return (
    <SafeAreaView style={s.root}>
      <ScrollView contentContainerStyle={s.wrap}>
        <Pressable accessibilityRole="button" onPress={onBack} hitSlop={10}><Text style={s.back}>‹ 뒤로</Text></Pressable>
        <Text style={s.title}>{name}</Text>
        <Text style={s.meta}>{formatWhen(updatedAt)} · {pageCount}장</Text>
        <View style={s.row}>
          <Button small variant="secondary" label="미리보기" onPress={onPreview} />
          <Button small label="저장 / 공유" onPress={onShare} />
        </View>
        <Text style={s.h}>이어서 작업하기</Text>
        <View style={s.grid}>{NEXT.map((t) => <ToolCard key={t.id} tool={t} onOpen={onOpen} />)}</View>
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  wrap: { padding: 20, paddingBottom: 36 },
  back: { color: colors.accentPress, fontSize: 17, fontWeight: '700' },
  title: { marginTop: 14, fontSize: 24, fontWeight: '800', color: colors.text },
  meta: { marginTop: 4, fontSize: 14, color: colors.sub },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 14 },
  h: { fontSize: 18, fontWeight: '800', color: colors.text, marginTop: 26, marginBottom: 12 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
});
