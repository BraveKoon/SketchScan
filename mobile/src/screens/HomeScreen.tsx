import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, LogoMark } from '../components/ui';
import { colors, radius } from '../theme';

const PERKS = ['페이지 수 제한 없음', '워터마크 없음', '광고·로그인 없음', '인터넷 없이 기기 안에서만 처리'];
const STEPS = [
  ['1', '찍거나 불러오기', '카메라로 여러 장을 연속 촬영하거나 앨범에서 고르세요.'],
  ['2', '다듬기', '필터·회전·순서를 바꾸면 문서가 깔끔해져요.'],
  ['3', 'PDF로 저장', '파일 앱에 저장하거나 바로 공유하세요.'],
] as const;

export function HomeScreen({ onScan, onImport }: { onScan: () => void; onImport: () => void }) {
  return (
    <SafeAreaView style={styles.root}>
      <ScrollView contentContainerStyle={styles.body} bounces={false}>
        <View style={styles.hero}>
          <LogoMark size={84} />
          <Text style={styles.title}>SketchScan</Text>
          <Text style={styles.lead}>찍으면 바로 PDF</Text>
        </View>

        <Button big label="📷  문서 스캔하기" onPress={onScan} />
        <Button big variant="secondary" label="🖼  사진에서 가져오기" onPress={onImport} style={{ marginTop: 12 }} />

        <View style={styles.card}>
          {STEPS.map(([n, t, d]) => (
            <View key={n} style={styles.step}>
              <View style={styles.stepNum}><Text style={styles.stepNumText}>{n}</Text></View>
              <View style={{ flex: 1 }}>
                <Text style={styles.stepTitle}>{t}</Text>
                <Text style={styles.stepDesc}>{d}</Text>
              </View>
            </View>
          ))}
        </View>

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
