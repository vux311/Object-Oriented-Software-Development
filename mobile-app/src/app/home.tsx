import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Redirect } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useAuth } from '../context/auth';
import { AlertLevel, mockAlerts, mockBirdCount, mockTelemetry } from '../data/mock';
import { colors } from '../theme';

const levelColor: Record<AlertLevel, string> = {
  critical: colors.danger,
  warning: colors.warning,
  info: colors.info,
};

export default function HomeScreen() {
  const { user: username, signOut: onLogout } = useAuth();

  // Chưa đăng nhập (hoặc vừa đăng xuất) thì quay về màn Đăng nhập.
  if (!username) return <Redirect href="/login" />;

  const t = mockTelemetry;
  const b = mockBirdCount;
  const diff = b.in - b.out;

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'left', 'right']}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.header}>
          <View>
            <Text style={styles.hello}>Xin chào, {username}</Text>
            <Text style={styles.house}>{t.houseName}</Text>
          </View>
          <Pressable onPress={onLogout} hitSlop={8}>
            <Text style={styles.logout}>Đăng xuất</Text>
          </Pressable>
        </View>

        <Text style={styles.section}>Môi trường (cập nhật {t.updatedAt})</Text>
        <View style={styles.row}>
          <Stat label="🌡️ Nhiệt độ" value={`${t.temperature}°C`} warn={t.temperature > 31} />
          <Stat label="💧 Độ ẩm" value={`${t.humidity}%`} warn={t.humidity < 75} />
        </View>

        <Text style={styles.section}>Số chim ({b.date})</Text>
        <View style={styles.row}>
          <Stat label="⬇️ Vào" value={b.in.toLocaleString('vi-VN')} />
          <Stat label="⬆️ Ra" value={b.out.toLocaleString('vi-VN')} />
        </View>
        <Text style={[styles.diff, { color: diff < 0 ? colors.danger : colors.primary }]}>
          Chênh lệch: {diff > 0 ? '+' : ''}
          {diff} con
        </Text>

        <Text style={styles.section}>Cảnh báo</Text>
        {mockAlerts.map((a) => (
          <View key={a.id} style={[styles.alert, { borderLeftColor: levelColor[a.level] }]}>
            <View style={styles.alertTop}>
              <Text style={[styles.alertTitle, { color: levelColor[a.level] }]}>{a.title}</Text>
              <Text style={styles.alertTime}>{a.time}</Text>
            </View>
            <Text style={styles.alertDetail}>{a.detail}</Text>
          </View>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}

function Stat({ label, value, warn }: { label: string; value: string; warn?: boolean }) {
  return (
    <View style={styles.stat}>
      <Text style={styles.statLabel}>{label}</Text>
      <Text style={[styles.statValue, warn && { color: colors.danger }]}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  content: { padding: 16, paddingBottom: 32 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  hello: { fontSize: 20, fontWeight: '700', color: colors.text },
  house: { fontSize: 14, color: colors.muted, marginTop: 2 },
  logout: { color: colors.primary, fontWeight: '600' },
  section: { fontSize: 15, fontWeight: '700', color: colors.text, marginTop: 24, marginBottom: 8 },
  row: { flexDirection: 'row', gap: 12 },
  stat: { flex: 1, backgroundColor: colors.card, borderRadius: 14, padding: 16 },
  statLabel: { fontSize: 14, color: colors.muted },
  statValue: { fontSize: 28, fontWeight: '700', color: colors.text, marginTop: 6 },
  diff: { marginTop: 8, fontSize: 14, fontWeight: '600' },
  alert: {
    backgroundColor: colors.card,
    borderRadius: 12,
    padding: 14,
    marginBottom: 10,
    borderLeftWidth: 4,
  },
  alertTop: { flexDirection: 'row', justifyContent: 'space-between' },
  alertTitle: { fontSize: 15, fontWeight: '700' },
  alertTime: { fontSize: 12, color: colors.muted },
  alertDetail: { fontSize: 14, color: colors.text, marginTop: 4 },
});
