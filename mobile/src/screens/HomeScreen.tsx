import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Empty, RecentRow, type RecentActions } from '../components/Cards';
import { TAB_BAR_SPACE } from '../components/TabBar';
import { LogoMark } from '../components/ui';
import type { SavedDoc } from '../library';
import { TOOLS, type Tool, type ToolId } from '../tools';
import { colors, radius, shadow } from '../theme';

const QUICK: ToolId[] = ['scan', 'photos', 'hwp', 'pages', 'document', 'pdf', 'hwpx'];
const PROMOS = [
  { icon: '📷', title: '찍으면 바로 PDF', body: '여러 장을 연속으로 찍고, 필터로 글자를 또렷하게 다듬어 저장하세요.' },
  { icon: '📘', title: '한글 파일도 그대로', body: 'HWP·HWPX를 열어 사진과 섞고, 한글 파일로도 저장할 수 있어요.' },
  { icon: '🔒', title: '무료, 내 기기 안에서만', body: '워터마크·광고·로그인이 없고 파일이 서버로 올라가지 않아요.' },
];
const byId = new Map(TOOLS.map((t) => [t.id, t]));

export function HomeScreen({ recent, onOpen, ...actions }: { recent: SavedDoc[]; onOpen: (t: Tool) => void } & RecentActions) {
  return (
    <SafeAreaView style={s.root} edges={['top']}>
      <ScrollView contentContainerStyle={{ paddingBottom: TAB_BAR_SPACE + 40 }}>
        <View style={s.top}><LogoMark size={34} /><Text style={s.brand}>SketchScan</Text></View>
        <Text style={s.h1}>환영합니다</Text>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.promos} snapToInterval={296} decelerationRate="fast">
          {PROMOS.map((p) => (
            <View key={p.title} style={s.promo}>
              <View style={s.promoArt}><Text style={{ fontSize: 34 }}>{p.icon}</Text></View>
              <View style={{ flex: 1 }}>
                <Text style={s.promoTitle}>{p.title}</Text>
                <Text style={s.promoBody}>{p.body}</Text>
              </View>
            </View>
          ))}
        </ScrollView>

        <Text style={s.h2}>무엇을 하시겠습니까?</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.quick}>
          {QUICK.map((id) => {
            const t = byId.get(id);
            if (!t) return null;
            return (
              <Pressable key={id} accessibilityRole="button" accessibilityLabel={t.title} onPress={() => onOpen(t)} style={s.q}>
                <View style={s.qIcon}><Text style={{ fontSize: 28 }}>{t.icon}</Text></View>
                <Text style={s.qLabel} numberOfLines={1}>{t.title}</Text>
              </Pressable>
            );
          })}
        </ScrollView>

        <View style={s.tabs}><Text style={s.tabOn}>최근 작업</Text></View>
        <View style={{ paddingHorizontal: 20 }}>
          {recent.length === 0
            ? <Empty text={'아직 작업한 문서가 없어요.\n문서를 스캔하거나 사진을 가져와 보세요.'} />
            : recent.map((r) => <RecentRow key={r.id} doc={r} {...actions} />)}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  top: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 20, paddingTop: 8 },
  brand: { fontSize: 17, fontWeight: '800', color: colors.text },
  h1: { fontSize: 34, fontWeight: '800', color: colors.text, marginTop: 22, marginHorizontal: 20, letterSpacing: -0.5 },
  promos: { paddingHorizontal: 20, gap: 12, paddingVertical: 18 },
  promo: { width: 284, flexDirection: 'row', gap: 14, alignItems: 'center', backgroundColor: colors.surface, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, padding: 14, ...shadow },
  promoArt: { width: 74, height: 96, borderRadius: radius.sm, backgroundColor: colors.accentSoft, alignItems: 'center', justifyContent: 'center' },
  promoTitle: { fontSize: 16, fontWeight: '800', color: colors.text },
  promoBody: { marginTop: 4, fontSize: 13, lineHeight: 19, color: colors.sub },
  h2: { fontSize: 20, fontWeight: '700', color: colors.text, marginHorizontal: 20, marginTop: 8 },
  quick: { paddingHorizontal: 20, gap: 12, paddingVertical: 14 },
  q: { width: 84, alignItems: 'center' },
  qIcon: { width: 76, height: 76, borderRadius: radius.md, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' },
  qLabel: { marginTop: 8, fontSize: 13, color: colors.text, fontWeight: '600' },
  tabs: { flexDirection: 'row', marginTop: 22, marginHorizontal: 20, borderBottomWidth: 1, borderBottomColor: colors.border },
  tabOn: { fontSize: 17, fontWeight: '800', color: colors.text, paddingVertical: 10, paddingHorizontal: 4, borderBottomWidth: 3, borderBottomColor: colors.accent, marginBottom: -1 },
});
