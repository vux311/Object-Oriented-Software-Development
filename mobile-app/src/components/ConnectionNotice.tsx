import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useMonitoring } from '../context/monitoring';
import { colors } from '../theme';

/** Báo lỗi tải dữ liệu hoặc mất realtime; ẩn khi mọi thứ bình thường. */
export function ConnectionNotice() {
  const { connection, error, refresh } = useMonitoring();

  if (error) {
    return (
      <View style={[styles.box, { borderLeftColor: colors.danger }]} accessibilityRole="alert">
        <Text style={styles.text}>{error}</Text>
        <Pressable accessibilityRole="button" onPress={refresh} hitSlop={8}>
          <Text style={styles.retry}>Thử lại</Text>
        </Pressable>
      </View>
    );
  }
  if (connection === 'disconnected') {
    return (
      <View style={[styles.box, { borderLeftColor: colors.warning }]} accessibilityRole="alert">
        <Text style={styles.text}>
          Mất kết nối realtime, đang thử lại. Số liệu bên dưới có thể đã cũ.
        </Text>
      </View>
    );
  }
  return null;
}

const styles = StyleSheet.create({
  box: {
    marginTop: 16,
    padding: 12,
    borderRadius: 10,
    borderLeftWidth: 4,
    backgroundColor: colors.card,
    gap: 6,
  },
  text: { fontSize: 14, color: colors.text, lineHeight: 20 },
  retry: { color: colors.primary, fontWeight: '700' },
});
