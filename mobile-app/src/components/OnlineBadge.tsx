import { StyleSheet, Text, View } from 'react-native';

import type { OnlineState } from '../context/monitoring';
import { colors } from '../theme';

const badge: Record<OnlineState, { label: string; color: string }> = {
  online: { label: 'Online', color: colors.primary },
  offline: { label: 'Offline', color: colors.danger },
  unknown: { label: 'Chờ tín hiệu', color: colors.muted },
};

export function OnlineBadge({ state }: { state: OnlineState }) {
  const { label, color } = badge[state];
  return (
    <View style={[styles.badge, { borderColor: color }]}>
      <View style={[styles.dot, { backgroundColor: color }]} />
      <Text style={[styles.text, { color }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  dot: { width: 8, height: 8, borderRadius: 4 },
  text: { fontSize: 13, fontWeight: '600' },
});
