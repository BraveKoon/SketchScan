import React from 'react';
import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { colors, radius } from '../theme';

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger';

export function Button({ label, onPress, variant = 'primary', big, small, disabled, style }: {
  label: string; onPress: () => void; variant?: Variant; big?: boolean; small?: boolean; disabled?: boolean; style?: StyleProp<ViewStyle>;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.btn, big && styles.big, small && styles.small,
        variant === 'primary' && { backgroundColor: pressed ? colors.accentPress : colors.accent },
        variant === 'secondary' && { backgroundColor: pressed ? colors.sunken : colors.surface, borderWidth: 1.5, borderColor: colors.border },
        variant === 'ghost' && { backgroundColor: pressed ? colors.sunken : 'transparent' },
        variant === 'danger' && { backgroundColor: pressed ? '#F3D9D6' : colors.surface, borderWidth: 1.5, borderColor: colors.border },
        disabled && { opacity: 0.45 },
        style,
      ]}
    >
      <Text style={[styles.btnText, big && styles.bigText, small && styles.smallText,
        variant === 'primary' && { color: '#fff' }, variant === 'danger' && { color: colors.danger }]}>{label}</Text>
    </Pressable>
  );
}

export function Chip({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="radio" accessibilityState={{ selected }} accessibilityLabel={label} onPress={onPress}
      style={[styles.chip, selected && { backgroundColor: colors.accent, borderColor: colors.accent }]}
    >
      <Text style={[styles.chipText, selected && { color: '#fff' }]}>{label}</Text>
    </Pressable>
  );
}

/** Segmented control (paper size, margin, quality). */
export function Segmented<T extends string>({ value, options, onChange }: {
  value: T; options: ReadonlyArray<{ value: T; label: string }>; onChange: (v: T) => void;
}) {
  return (
    <View style={styles.seg} accessibilityRole="radiogroup">
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Pressable key={o.value} accessibilityRole="radio" accessibilityState={{ selected: on }} onPress={() => onChange(o.value)}
            style={[styles.segItem, on && styles.segOn]}>
            <Text style={[styles.segText, on && { color: colors.text }]}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** Small orange rounded-square app mark drawn with plain Views (no image asset needed). */
export function LogoMark({ size = 72 }: { size?: number }) {
  const s = size / 72;
  return (
    <View style={{ width: size, height: size, borderRadius: size * 0.28, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center' }}>
      <View style={{ width: 30 * s, height: 40 * s, borderRadius: 6 * s, backgroundColor: '#fff' }} />
      <View style={{ position: 'absolute', left: 11 * s, right: 11 * s, top: 36 * s - 3 * s, height: 7 * s, borderRadius: 4 * s, backgroundColor: '#C9532F', borderWidth: 2.5 * s, borderColor: '#fff' }} />
    </View>
  );
}

const styles = StyleSheet.create({
  btn: { minHeight: 48, paddingHorizontal: 18, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  big: { minHeight: 58, borderRadius: radius.md + 2 },
  btnText: { fontSize: 16, fontWeight: '700', color: colors.text },
  bigText: { fontSize: 18 },
  small: { minHeight: 42, paddingHorizontal: 14 },
  smallText: { fontSize: 15 },
  chip: { paddingVertical: 9, paddingHorizontal: 16, borderRadius: radius.pill, borderWidth: 1.5, borderColor: colors.border, backgroundColor: colors.surface },
  chipText: { fontSize: 15, fontWeight: '700', color: colors.text },
  seg: { flexDirection: 'row', backgroundColor: colors.sunken, borderRadius: radius.md - 2, padding: 3, gap: 3 },
  segItem: { flex: 1, minHeight: 40, alignItems: 'center', justifyContent: 'center', borderRadius: radius.md - 5 },
  segOn: { backgroundColor: colors.surface, shadowColor: '#3C2814', shadowOpacity: 0.15, shadowRadius: 3, shadowOffset: { width: 0, height: 1 }, elevation: 1 },
  segText: { fontSize: 15, fontWeight: '700', color: colors.sub },
});
