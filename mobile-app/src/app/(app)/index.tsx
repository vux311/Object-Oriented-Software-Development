import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Link } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ConnectionNotice } from '../../components/ConnectionNotice';
import { HouseZonePicker } from '../../components/HouseZonePicker';
import { OnlineBadge } from '../../components/OnlineBadge';
import { useAuth } from '../../context/auth';
import { useMonitoring } from '../../context/monitoring';
import { AlertLevel, mockAlerts, mockBirdCount } from '../../data/mock';
import { colors } from '../../theme';

const levelColor: Record<AlertLevel, string> = {
  critical: colors.danger,
  warning: colors.warning,
  info: colors.info,
};

const format = (value: number | undefined, unit: string) =>
  value === undefined ? '--' : `${value.toLocaleString('vi-VN')}${unit}`;

export default function HomeScreen() {
  const { user, signOut } = useAuth();
  const { zone, telemetry: t, isLoading, refresh, getOnlineState } = useMonitoring();
  const limits = zone?.thresholds;
  const b = mockBirdCount;
  const diff = b.in - b.out;

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'left', 'right']}>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={isLoading} onRefresh={refresh} />}
      >
        <View style={styles.header}>
          <Text style={styles.hello}>Xin chào, {user?.fullName}</Text>
          <Pressable accessibilityRole="button" onPress={signOut} hitSlop={8}>
            <Text style={styles.logout}>Đăng xuất</Text>
          </Pressable>
        </View>

        <ConnectionNotice />
        <HouseZonePicker />

        {zone ? (
          <>
            <Text style={styles.section}>Môi trường</Text>
            <Text style={styles.updated}>
              {t
                ? `Đo lúc ${new Date(t.ts * 1000).toLocaleString('vi-VN')}`
                : 'Chưa có số đo nào từ tầng này'}
            </Text>
            <View style={styles.row}>
              <Stat
                label="🌡️ Nhiệt độ"
                value={format(t?.temp, '°C')}
                warn={!!t && !!limits && t.temp > limits.tempMax}
              />
              <Stat
                label="💧 Độ ẩm"
                value={format(t?.hum, '%')}
                warn={!!t && !!limits && t.hum < limits.humMin}
              />
            </View>
            <View style={styles.row}>
              <Stat
                small
                label="💡 Ánh sáng"
                value={format(t?.light, ' lux')}
                warn={!!t && !!limits && t.light > limits.lightMax}
              />
              <Stat
                small
                label="🌫️ CO₂"
                value={format(t?.co2, ' ppm')}
                warn={!!t && !!limits && t.co2 > limits.co2Max}
              />
              <Stat
                small
                label="🔊 Âm thanh"
                value={format(t?.soundDb, ' dB')}
                warn={!!t && !!limits && t.soundDb < limits.soundMin}
              />
            </View>

            <Text style={styles.section}>Thiết bị</Text>
            {zone.devices.length === 0 ? (
              <Text style={styles.updated}>Tầng này chưa có thiết bị nào.</Text>
            ) : (
              zone.devices.map((device) => (
                <View key={device.deviceId} style={styles.device}>
                  <Text style={styles.deviceName}>{device.name}</Text>
                  <OnlineBadge state={getOnlineState(device)} />
                </View>
              ))
            )}
            <Link href="/control" asChild>
              <Pressable accessibilityRole="button" style={styles.button}>
                <Text style={styles.buttonText}>Điều khiển thiết bị</Text>
              </Pressable>
            </Link>
          </>
        ) : null}

        <Text style={styles.section}>Số chim (dữ liệu mẫu)</Text>
        <View style={styles.row}>
          <Stat label="⬇️ Vào" value={b.in.toLocaleString('vi-VN')} />
          <Stat label="⬆️ Ra" value={b.out.toLocaleString('vi-VN')} />
        </View>
        <Text style={[styles.diff, { color: diff < 0 ? colors.danger : colors.primary }]}>
          Chênh lệch: {diff > 0 ? '+' : ''}
          {diff} con
        </Text>

        <Text style={styles.section}>Cảnh báo (dữ liệu mẫu)</Text>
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

interface StatProps {
  label: string;
  value: string;
  warn?: boolean;
  small?: boolean;
}

function Stat({ label, value, warn, small }: StatProps) {
  return (
    <View style={[styles.stat, small && styles.statSmall]}>
      <Text style={[styles.statLabel, small && styles.statLabelSmall]}>{label}</Text>
      <Text
        style={[styles.statValue, small && styles.statValueSmall, warn && { color: colors.danger }]}
      >
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  content: { padding: 16, paddingBottom: 32 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  hello: { flex: 1, fontSize: 20, fontWeight: '700', color: colors.text },
  logout: { color: colors.primary, fontWeight: '600' },
  section: { fontSize: 15, fontWeight: '700', color: colors.text, marginTop: 24, marginBottom: 8 },
  updated: { fontSize: 13, color: colors.muted, marginBottom: 8 },
  row: { flexDirection: 'row', gap: 12, marginBottom: 12 },
  stat: { flex: 1, backgroundColor: colors.card, borderRadius: 14, padding: 16 },
  statLabel: { fontSize: 14, color: colors.muted },
  statValue: { fontSize: 28, fontWeight: '700', color: colors.text, marginTop: 6 },
  statSmall: { padding: 12 },
  statLabelSmall: { fontSize: 12 },
  statValueSmall: { fontSize: 17 },
  device: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 12,
    backgroundColor: colors.card,
    borderRadius: 12,
    padding: 14,
    marginBottom: 8,
  },
  deviceName: { flex: 1, fontSize: 15, color: colors.text },
  button: {
    backgroundColor: colors.primary,
    borderRadius: 10,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 8,
  },
  buttonText: { color: '#fff', fontSize: 16, fontWeight: '700' },
  diff: { fontSize: 14, fontWeight: '600' },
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
