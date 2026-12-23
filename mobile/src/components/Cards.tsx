import React from 'react';
import { ActionSheetIOS, Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import type { SavedDoc } from '../library';
import type { Tool } from '../tools';
import { colors, radius, shadow } from '../theme';
import { PageImage } from './PageImage';

export function ToolCard({ tool, onOpen }: { tool: Tool; onOpen: (t: Tool) => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={tool.title} onPress={() => onOpen(tool)}
      style={({ pressed }) => [s.card, pressed && { backgroundColor: colors.sunken }]}>
      <View style={s.iconWrap}><Text style={s.icon}>{tool.icon}</Text></View>
      <Text style={s.cardTitle}>{tool.title}</Text>
      <Text style={s.cardDesc} numberOfLines={3}>{tool.desc}</Text>
    </Pressable>
  );
}

export function formatWhen(t: number) {
  const d = new Date(t);
  return `${d.getMonth() + 1}월 ${d.getDate()}일 ${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`;
}

export interface RecentActions {
  onContinue: (d: SavedDoc) => void; onPreview: (d: SavedDoc) => void; onShare: (d: SavedDoc) => void; onDelete: (d: SavedDoc) => void;
}

/** Tapping a document goes on working with it; the menu has the rest. */
export function RecentRow({ doc, onContinue, onPreview, onShare, onDelete }: { doc: SavedDoc } & RecentActions) {
  const remove = () => Alert.alert('문서를 삭제할까요?', `"${doc.name}" ${doc.pages.length}장을 이 앱에서 지웁니다. 되돌릴 수 없어요.`, [
    { text: '취소', style: 'cancel' },
    { text: '삭제', style: 'destructive', onPress: () => onDelete(doc) },
  ]);
  const menu = () => ActionSheetIOS.showActionSheetWithOptions(
    { title: doc.name, options: ['미리보기', '저장 / 공유', '삭제', '취소'], destructiveButtonIndex: 2, cancelButtonIndex: 3 },
    (i) => {
      if (i === 0) onPreview(doc);
      if (i === 1) onShare(doc);
      if (i === 2) remove();
    },
  );
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`${doc.name}, 이어서 작업`} onPress={() => onContinue(doc)} style={s.row}>
      <View style={s.thumb}><PageImage page={doc.pages[0]} width={42} height={54} /></View>
      <View style={{ flex: 1 }}>
        <Text style={s.rowName} numberOfLines={1}>{doc.name}</Text>
        <Text style={s.rowMeta}>{formatWhen(doc.updatedAt)} · {doc.pages.length}장</Text>
      </View>
      <Pressable accessibilityRole="button" accessibilityLabel={`${doc.name} 메뉴`} hitSlop={10} onPress={menu}>
        <Text style={s.more}>⋯</Text>
      </Pressable>
    </Pressable>
  );
}

export function Empty({ text }: { text: string }) {
  return <Text style={s.empty}>{text}</Text>;
}

const s = StyleSheet.create({
  card: { width: '47.8%', flexGrow: 1, backgroundColor: colors.surface, borderRadius: radius.lg, padding: 14, borderWidth: 1, borderColor: colors.border, minHeight: 132, ...shadow },
  iconWrap: { width: 44, height: 44, borderRadius: radius.sm + 2, backgroundColor: colors.accentSoft, alignItems: 'center', justifyContent: 'center' },
  icon: { fontSize: 22 },
  cardTitle: { marginTop: 10, fontSize: 16, fontWeight: '700', color: colors.text },
  cardDesc: { marginTop: 3, fontSize: 13, color: colors.sub, lineHeight: 18 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: colors.border },
  thumb: { width: 44, height: 56, borderRadius: 6, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, overflow: 'hidden' },
  rowName: { fontSize: 17, fontWeight: '600', color: colors.text },
  rowMeta: { marginTop: 3, fontSize: 13, color: colors.sub },
  more: { fontSize: 26, color: colors.sub, paddingHorizontal: 6 },
  empty: { textAlign: 'center', color: colors.sub, marginTop: 28, fontSize: 15, lineHeight: 22 },
});
