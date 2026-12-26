import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ConnectionNotice } from '../../components/ConnectionNotice';
import { DeviceControlCard } from '../../components/DeviceControlCard';
import { HouseZonePicker } from '../../components/HouseZonePicker';
import { OnlineBadge } from '../../components/OnlineBadge';
import { useMonitoring } from '../../context/monitoring';
import { CONTROLLABLE_DEVICES, type ZoneDevice } from '../../types/api';
import { colors } from '../../theme';

export default function ControlScreen() {
  const { zone } = useMonitoring();
  const controllers = zone?.devices.filter((d) => d.type === 'controller') ?? [];

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'left', 'right']}>
      <ScrollView contentContainerStyle={styles.content}>
        <Pressable
          accessibilityRole="button"
          hitSlop={8}
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
        >
          <Text style={styles.back}>‹ Trang chủ</Text>
        </Pressable>
        <Text style={styles.title}>Điều khiển thiết bị</Text>
        <ConnectionNotice />
        <HouseZonePicker />

        {controllers.map((controller) => (
          <ControllerSection key={controller.deviceId} controller={controller} />
        ))}
        {zone && controllers.length === 0 ? (
          <Text style={styles.empty}>
            Tầng này chưa có bộ điều khiển. Hãy thêm thiết bị loại controller trên Web Dashboard.
          </Text>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

function ControllerSection({ controller }: { controller: ZoneDevice }) {
  const { getOnlineState, getDeviceState, getPending, getControlError, sendControl } =
    useMonitoring();
  const { deviceId } = controller;
  const online = getOnlineState(controller);
  const state = getDeviceState(deviceId);

  return (
    <View style={styles.section}>
      <View style={styles.sectionTop}>
        <View style={styles.flex}>
          <Text style={styles.name}>{controller.name}</Text>
          <Text style={styles.meta}>
            {state
              ? `Thiết bị báo lúc ${new Date(state.receivedAt).toLocaleTimeString('vi-VN')}`
              : 'Thiết bị chưa báo trạng thái'}
          </Text>
        </View>
        <OnlineBadge state={online} />
      </View>
      {online === 'offline' ? (
        <Text style={styles.offline}>
          Thiết bị đang Offline. Lệnh gửi lúc này có thể không được thực hiện.
        </Text>
      ) : null}
      {CONTROLLABLE_DEVICES.map((device) => (
        <DeviceControlCard
          key={device}
          device={device}
          channel={state?.channels[device] ?? null}
          pending={getPending(deviceId, device)}
          error={getControlError(deviceId, device)}
          onControl={(next) => void sendControl(deviceId, { device, ...next })}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  flex: { flex: 1 },
  content: { padding: 16, paddingBottom: 32 },
  back: { color: colors.primary, fontSize: 16, fontWeight: '600' },
  title: { fontSize: 22, fontWeight: '700', color: colors.text, marginTop: 8 },
  section: { marginTop: 24 },
  sectionTop: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 12 },
  name: { fontSize: 16, fontWeight: '700', color: colors.text },
  meta: { fontSize: 13, color: colors.muted, marginTop: 2 },
  offline: { fontSize: 14, color: colors.danger, marginBottom: 12, lineHeight: 20 },
  empty: { fontSize: 14, color: colors.muted, marginTop: 24, lineHeight: 20 },
});
