import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

import type { PendingCommand } from '../context/monitoring';
import type { ChannelState, ControllableDevice } from '../types/api';
import { colors } from '../theme';
import { Segmented } from './Segmented';

const deviceInfo: Record<ControllableDevice, { name: string; icon: string }> = {
  mist: { name: 'Máy phun sương', icon: '💧' },
  fan: { name: 'Quạt thông gió', icon: '🌀' },
  heater: { name: 'Máy sưởi', icon: '🔥' },
  audio: { name: 'Loa ru', icon: '🔊' },
};

interface DeviceControlCardProps {
  device: ControllableDevice;
  /** Trạng thái thật do thiết bị báo về, null nếu chưa nhận được. */
  channel: ChannelState | null;
  pending: PendingCommand | null;
  error: string | null;
  onControl: (next: ChannelState) => void;
}

export function DeviceControlCard(props: DeviceControlCardProps) {
  const { device, channel, pending, error, onControl } = props;
  const { name, icon } = deviceInfo[device];

  return (
    <View style={styles.card}>
      <View style={styles.top}>
        <Text style={styles.name}>
          {icon} {name}
        </Text>
        {pending ? (
          <View style={styles.pending}>
            <ActivityIndicator size="small" color={colors.primary} />
            <Text style={styles.muted}>Đang chờ thiết bị</Text>
          </View>
        ) : channel ? null : (
          <Text style={styles.muted}>Chưa rõ trạng thái</Text>
        )}
      </View>
      <View style={styles.controls}>
        <Segmented
          label={`Nguồn ${name}`}
          options={[
            { value: 'OFF', label: 'Tắt' },
            { value: 'ON', label: 'Bật' },
          ]}
          value={channel?.state ?? null}
          disabled={!!pending}
          // Bật/tắt tay phải chuyển sang MANUAL, nếu không luật tự động sẽ ghi đè ngay.
          onChange={(state) => onControl({ state, mode: 'MANUAL' })}
        />
        <Segmented
          label={`Chế độ ${name}`}
          options={[
            { value: 'AUTO', label: 'Tự động' },
            { value: 'MANUAL', label: 'Thủ công' },
          ]}
          value={channel?.mode ?? null}
          // API bắt buộc gửi kèm state nên chỉ đổi chế độ khi đã biết trạng thái hiện tại.
          disabled={!!pending || !channel}
          onChange={(mode) => channel && onControl({ state: channel.state, mode })}
        />
      </View>
      {error ? (
        <Text style={styles.error} accessibilityRole="alert">
          {error}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.card, borderRadius: 14, padding: 14, gap: 12, marginBottom: 12 },
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: 22 },
  name: { fontSize: 16, fontWeight: '700', color: colors.text },
  pending: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  muted: { fontSize: 13, color: colors.muted },
  controls: { flexDirection: 'row', gap: 10 },
  error: { fontSize: 13, color: colors.danger },
});
