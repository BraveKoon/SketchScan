import React from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, LogoMark } from '../components/ui';
import { PageImage } from '../components/PageImage';
import type { SavedDoc } from '../library';
import { colors, radius } from '../theme';

const PERKS = ['페이지 수 제한 없음', '워터마크 없음', '광고·로그인 없음', '인터넷 없이 기기 안에서만 처리'];
const STEPS = [
  ['1', '찍거나 불러오기', '카메라로 연속 촬영하거나 앨범·한글 파일에서 가져오세요.'],
  ['2', '다듬기', '필터·회전·순서를 바꾸면 문서가 깔끔해져요.'],
  ['3', 'PDF·한글로 저장', '파일 앱에 저장하거나 바로 공유하세요.'],
] as const;

const when = (t: number) => {
  const d = new Date(t);
  const time = `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`;
  return `${d.getMonth() + 1}월 ${d.getDate()}일 ${time}`;
};

export function HomeScreen({ recents, onScan, onImport, onImportHwp, onOpen, onDelete }: {
  recents: SavedDoc[]; onScan: () => void; onImport: () => void; onImportHwp: () => void;
  onOpen: (doc: SavedDoc) => void; onDelete: (doc: SavedDoc) => void;
}) {
  const confirmDelete = (doc: SavedDoc) => Alert.alert('이 문서를 삭제할까요?', `"${doc.name}" ${doc.pages.length}장이 이 기기의 최근 파일에서 지워져요.`, [
    { text: '취소', style: 'cancel' },
    { text: '삭제', style: 'destructive', onPress: () => onDelete(doc) },
  ]);
  const first = recents.length === 0;
  return (
    <SafeAreaView style={styles.root}>
      <ScrollView contentContainerStyle={styles.body} bounces={false}>
        <View style={[styles.hero, !first && styles.heroSmall]}>
          <LogoMark size={first ? 84 : 52} />
          <Text style={[styles.title, !first && styles.titleSmall]}>SketchScan</Text>
          {first && <Text style={styles.lead}>찍으면 바로 PDF</Text>}
        </View>

        <Button big label="📷  문서 스캔하기" onPress={onScan} />
        <Button big variant="secondary" label="🖼  사진에서 가져오기" onPress={onImport} style={{ marginTop: 12 }} />
        <Button big variant="secondary" label="📄  한글 파일 열기 (hwp·hwpx)" onPress={onImportHwp} style={{ marginTop: 12 }} />

        {!first && (
          <View style={styles.recents}>
            <Text style={styles.recentsTitle} accessibilityRole="header">최근 파일</Text>
            <Text style={styles.stepDesc}>누르면 하던 작업을 이어서 할 수 있어요</Text>
            {recents.map((doc) => (
              <View key={doc.id} style={styles.doc}>
                <Pressable accessibilityRole="button" accessibilityLabel={`${doc.name}, ${doc.pages.length}장, 이어서 편집`}
                  onPress={() => onOpen(doc)} style={({ pressed }) => [styles.docOpen, pressed && { opacity: 0.7 }]}>
                  <View style={styles.docThumb}><PageImage page={doc.pages[0]} width={54} height={70} /></View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.stepTitle} numberOfLines={2}>{doc.name}</Text>
                    <Text style={styles.stepDesc}>{doc.pages.length}장 · {when(doc.updatedAt)}</Text>
                  </View>
                </Pressable>
                <Pressable accessibilityRole="button" accessibilityLabel={`${doc.name} 삭제`} onPress={() => confirmDelete(doc)} style={styles.docDelete}>
                  <Text style={styles.docDeleteText}>✕</Text>
                </Pressable>
              </View>
            ))}
          </View>
        )}

        {first && <View style={styles.card}>
          {STEPS.map(([n, t, d]) => (
            <View key={n} style={styles.step}>
              <View style={styles.stepNum}><Text style={styles.stepNumText}>{n}</Text></View>
              <View style={{ flex: 1 }}>
                <Text style={styles.stepTitle}>{t}</Text>
                <Text style={styles.stepDesc}>{d}</Text>
              </View>
            </View>
          ))}
        </View>}

        <View style={styles.perks}>
          {PERKS.map((p) => (
            <View key={p} style={styles.perk}><Text style={styles.perkText}>✓ {p}</Text></View>
          ))}
        </View>
        <Text style={styles.foot}>모든 기능이 무료예요</Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  body: { padding: 24, paddingBottom: 36 },
  hero: { alignItems: 'center', marginTop: 20, marginBottom: 30 },
  title: { marginTop: 16, fontSize: 32, fontWeight: '800', color: colors.text, letterSpacing: -0.5 },
  lead: { marginTop: 4, fontSize: 17, color: colors.sub },
  heroSmall: { flexDirection: 'row', justifyContent: 'center', gap: 12, marginTop: 4, marginBottom: 20 },
  titleSmall: { marginTop: 0, fontSize: 26 },
  recents: { marginTop: 28, gap: 10 },
  recentsTitle: { fontSize: 20, fontWeight: '800', color: colors.text },
  doc: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.surface, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border },
  docOpen: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 14, padding: 10 },
  docThumb: { borderRadius: 6, overflow: 'hidden', backgroundColor: colors.sunken },
  docDelete: { width: 48, minHeight: 48, alignItems: 'center', justifyContent: 'center' },
  docDeleteText: { fontSize: 16, fontWeight: '700', color: colors.sub },
  card: { marginTop: 28, backgroundColor: colors.surface, borderRadius: radius.lg, padding: 18, gap: 16, borderWidth: 1, borderColor: colors.border },
  step: { flexDirection: 'row', gap: 14, alignItems: 'flex-start' },
  stepNum: { width: 32, height: 32, borderRadius: 16, backgroundColor: colors.accentSoft, alignItems: 'center', justifyContent: 'center' },
  stepNumText: { color: colors.accentPress, fontWeight: '800', fontSize: 16 },
  stepTitle: { fontSize: 16, fontWeight: '700', color: colors.text },
  stepDesc: { marginTop: 2, fontSize: 14, color: colors.sub, lineHeight: 20 },
  perks: { marginTop: 22, flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'center' },
  perk: { backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, borderRadius: radius.pill, paddingVertical: 6, paddingHorizontal: 12 },
  perkText: { color: colors.sub, fontSize: 13, fontWeight: '600' },
  foot: { marginTop: 16, textAlign: 'center', color: colors.accentPress, fontWeight: '700' },
});
