import { Stack } from 'expo-router';

import { MonitoringProvider } from '../../context/monitoring';

// Provider nằm trong nhóm cần đăng nhập: đăng xuất là gỡ bỏ, socket và dữ liệu cũ mất theo.
export default function AppLayout() {
  return (
    <MonitoringProvider>
      <Stack screenOptions={{ headerShown: false }} />
    </MonitoringProvider>
  );
}
