import React, { useRef, useState } from 'react';
import { ActivityIndicator, Image, Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import * as Haptics from 'expo-haptics';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button } from '../components/ui';
import type { Photo } from '../files';
import { colors } from '../theme';
import type { ScanPage } from '../types';

export function CameraScreen({ shots, onShot, onDone, onClose, onImport }: {
  shots: ScanPage[]; onShot: (p: Photo) => Promise<void>; onDone: () => void; onClose: () => void; onImport: () => void;
}) {
  const [permission, requestPermission] = useCameraPermissions();
  const camera = useRef<CameraView>(null);
  const [flash, setFlash] = useState(false);
  const [busy, setBusy] = useState(false);
  const insets = useSafeAreaInsets();

  if (!permission) return <View style={styles.dark} />;

  if (!permission.granted) {
    return (
      <SafeAreaView style={styles.ask}>
        <Text style={styles.askEmoji}>📷</Text>
        <Text style={styles.askTitle}>카메라를 사용할 수 있게 해 주세요</Text>
        <Text style={styles.askBody}>문서를 촬영하려면 카메라 접근이 필요해요. 촬영한 사진은 기기 밖으로 나가지 않아요.</Text>
        {permission.canAskAgain
          ? <Button big label="카메라 허용하기" onPress={requestPermission} style={styles.askBtn} />
          : <Button big label="설정에서 허용하기" onPress={() => Linking.openSettings()} style={styles.askBtn} />}
        <Button variant="secondary" label="사진 앨범에서 가져오기" onPress={onImport} style={styles.askBtn} />
        <Button variant="ghost" label="뒤로" onPress={onClose} style={styles.askBtn} />
      </SafeAreaView>
    );
  }

  const shoot = async () => {
    if (busy || !camera.current) return;
    setBusy(true);
    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
      const pic = await camera.current.takePictureAsync({ quality: 0.92, skipProcessing: false });
      await onShot({ uri: pic.uri, width: pic.width, height: pic.height });
    } finally { setBusy(false); }
  };

  const last = shots[shots.length - 1];
  return (
    <View style={styles.dark}>
      <CameraView ref={camera} style={StyleSheet.absoluteFill} facing="back" enableTorch={flash} />
      <View pointerEvents="none" style={[styles.guide, { top: insets.top + 72, bottom: insets.bottom + 168 }]} />
      <Text style={[styles.hint, { top: insets.top + 80 }]}>문서가 틀 안에 들어오게 맞춰 주세요</Text>

      <View style={[styles.top, { paddingTop: insets.top + 8 }]}>
        <Pressable accessibilityRole="button" accessibilityLabel="닫기" onPress={onClose} style={styles.round}><Text style={styles.roundText}>✕</Text></Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel={flash ? '플래시 끄기' : '플래시 켜기'} onPress={() => setFlash((f) => !f)}
          style={[styles.round, flash && { backgroundColor: colors.accent }]}><Text style={styles.roundText}>{flash ? '🔦 켜짐' : '🔦'}</Text></Pressable>
      </View>

      <View style={[styles.bottom, { paddingBottom: insets.bottom + 18 }]}>
        <View style={styles.side}>
          {last ? (
            <View>
              <Image source={{ uri: last.uri }} style={styles.thumb} />
              <View style={styles.badge}><Text style={styles.badgeText}>{shots.length}</Text></View>
            </View>
          ) : (
            <Pressable accessibilityRole="button" accessibilityLabel="앨범에서 가져오기" onPress={onImport} style={styles.round}><Text style={styles.roundText}>🖼</Text></Pressable>
          )}
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel="촬영" onPress={shoot} style={styles.shutterOuter}>
          {busy ? <ActivityIndicator color="#fff" /> : <View style={styles.shutterInner} />}
        </Pressable>
        <View style={styles.side}>
          {shots.length > 0 && <Button label={`완료 (${shots.length})`} onPress={onDone} />}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  dark: { flex: 1, backgroundColor: '#000' },
  ask: { flex: 1, backgroundColor: colors.bg, padding: 28, justifyContent: 'center', gap: 12 },
  askEmoji: { fontSize: 56, textAlign: 'center' },
  askTitle: { fontSize: 24, fontWeight: '800', color: colors.text, textAlign: 'center' },
  askBody: { fontSize: 16, color: colors.sub, textAlign: 'center', lineHeight: 23, marginBottom: 12 },
  askBtn: { alignSelf: 'stretch' },
  guide: { position: 'absolute', left: 22, right: 22, borderWidth: 3, borderColor: 'rgba(255,255,255,0.85)', borderRadius: 16 },
  hint: { position: 'absolute', alignSelf: 'center', color: '#fff', fontWeight: '700', fontSize: 15, textShadowColor: 'rgba(0,0,0,0.6)', textShadowRadius: 6 },
  top: { position: 'absolute', left: 0, right: 0, top: 0, flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 18 },
  round: { minWidth: 48, height: 48, paddingHorizontal: 12, borderRadius: 24, backgroundColor: 'rgba(0,0,0,0.5)', alignItems: 'center', justifyContent: 'center' },
  roundText: { color: '#fff', fontSize: 18, fontWeight: '700' },
  bottom: { position: 'absolute', left: 0, right: 0, bottom: 0, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 18, paddingTop: 18, backgroundColor: 'rgba(0,0,0,0.45)' },
  side: { width: 104, alignItems: 'center' },
  thumb: { width: 54, height: 72, borderRadius: 8, borderWidth: 2, borderColor: '#fff' },
  badge: { position: 'absolute', top: -8, right: -8, minWidth: 24, height: 24, paddingHorizontal: 6, borderRadius: 12, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center' },
  badgeText: { color: '#fff', fontWeight: '800', fontSize: 13 },
  shutterOuter: { width: 82, height: 82, borderRadius: 41, borderWidth: 5, borderColor: '#fff', alignItems: 'center', justifyContent: 'center' },
  shutterInner: { width: 62, height: 62, borderRadius: 31, backgroundColor: colors.accent },
});
