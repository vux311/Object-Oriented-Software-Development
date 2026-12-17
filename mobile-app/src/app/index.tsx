import { Redirect } from 'expo-router';

import { useAuth } from '../context/auth';

// "/" chuyển sang Trang chủ nếu đã đăng nhập, ngược lại sang Đăng nhập.
export default function Index() {
  const { user } = useAuth();
  return <Redirect href={user ? '/home' : '/login'} />;
}
