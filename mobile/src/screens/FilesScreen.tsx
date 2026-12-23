import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Empty, RecentRow, type RecentActions } from '../components/Cards';
import { TAB_BAR_SPACE } from '../components/TabBar';
import type { SavedDoc } from '../library';
import { colors } from '../theme';

export function FilesScreen({ recent, onPhotos, onHwp, onRecent, ...actions }: {
  recent: SavedDoc[]; onPhotos: () => void; onHwp: () => void; onRecent: () => void;
} & RecentActions) {
  const rows: { icon: string; label: string; onPress: () => void }[] = [
    { icon: '🕘', label: '최근 파일', onPress: onRecent },
    { icon: '📁', label: 'iPhone 파일 (HWP·HWPX)', onPress: onHwp },
    { icon: '🖼️', label: '사진 보관함', onPress: onPhotos },
  ];
  return (
    <SafeAreaView style={s.root} edges={['top']}>
      <ScrollView contentContainerStyle={{ paddingBottom: TAB_BAR_SPACE + 40 }}>
        <Text style={s.h1}>파일 위치</Text>
        <View style={s.list}>
          {rows.map((r) => (
            <Pressable key={r.icon} accessibilityRole="button" accessibilityLabel={r.label} onPress={r.onPress} style={s.row}>
              <Text style={s.icon}>{r.icon}</Text>
              <Text style={s.label}>{r.label}</Text>
              <Text style={s.chev}>›</Text>
            </Pressable>
          ))}
        </View>
        <Text style={s.h2}>이 앱에 저장된 파일</Text>
        <View style={{ paddingHorizontal: 20 }}>
          {recent.length === 0 ? <Empty text="아직 저장된 파일이 없어요." /> : recent.map((r) => <RecentRow key={r.id} doc={r} {...actions} />)}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  h1: { fontSize: 34, fontWeight: '800', color: colors.text, marginTop: 14, marginHorizontal: 20, letterSpacing: -0.5 },
  list: { marginTop: 14, marginHorizontal: 20 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 18, borderBottomWidth: 1, borderBottomColor: colors.border },
  icon: { fontSize: 22, width: 30 },
  label: { flex: 1, fontSize: 18, color: colors.text },
  chev: { fontSize: 26, color: colors.sub },
  h2: { fontSize: 14, fontWeight: '800', color: colors.sub, marginHorizontal: 20, marginTop: 26 },
});
