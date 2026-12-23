import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Empty, RecentRow, ToolCard, type RecentActions } from '../components/Cards';
import { TAB_BAR_SPACE } from '../components/TabBar';
import type { SavedDoc } from '../library';
import { TOOLS, type Tool } from '../tools';
import { colors, radius } from '../theme';

export function SearchScreen({ recent, onOpen, ...actions }: { recent: SavedDoc[]; onOpen: (t: Tool) => void } & RecentActions) {
  const [q, setQ] = useState('');
  const k = q.trim().toLowerCase();
  const tools = k ? TOOLS.filter((t) => (t.title + t.desc).toLowerCase().includes(k)) : [];
  const files = k ? recent.filter((r) => r.name.toLowerCase().includes(k)) : [];
  return (
    <SafeAreaView style={s.root} edges={['top']}>
      <View style={s.box}>
        <Text style={{ fontSize: 18 }}>🔍</Text>
        <TextInput style={s.input} value={q} onChangeText={setQ} placeholder="도구와 파일 검색" placeholderTextColor={colors.sub}
          autoCorrect={false} autoCapitalize="none" clearButtonMode="while-editing" />
      </View>
      <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: TAB_BAR_SPACE + 40 }} keyboardShouldPersistTaps="handled">
        {!k && <Empty text={'찾고 싶은 도구나 작업한 문서의\n이름을 입력해 보세요.'} />}
        {k && tools.length + files.length === 0 && <Empty text="검색 결과가 없어요." />}
        {tools.length > 0 && <Text style={s.h}>도구</Text>}
        <View style={s.grid}>{tools.map((t) => <ToolCard key={t.id} tool={t} onOpen={onOpen} />)}</View>
        {files.length > 0 && <Text style={s.h}>파일</Text>}
        {files.map((r) => <RecentRow key={r.id} doc={r} {...actions} />)}
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  box: { flexDirection: 'row', alignItems: 'center', gap: 10, margin: 20, marginTop: 16, paddingHorizontal: 16, backgroundColor: colors.surface, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.border },
  input: { flex: 1, paddingVertical: 14, fontSize: 16, color: colors.text },
  h: { fontSize: 14, fontWeight: '800', color: colors.sub, marginTop: 10, marginBottom: 10 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
});
