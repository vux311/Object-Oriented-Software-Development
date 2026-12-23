import { useState } from 'react';
import { StyleSheet } from 'react-native';
import { Link } from 'expo-router';

import { AuthForm, Field } from '../components/AuthForm';
import { useAuth } from '../context/auth';
import { useSubmit } from '../hooks/useSubmit';
import { colors } from '../theme';

export default function LoginScreen() {
  const { signIn, notice } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const { error, isSubmitting, submit } = useSubmit(
    () => (!email.trim() || !password ? 'Vui lòng nhập email và mật khẩu.' : null),
    () => signIn({ email, password }),
  );

  return (
    <AuthForm
      subtitle="Giám sát nhà yến thông minh"
      error={error ?? notice}
      submitLabel="Đăng nhập"
      isSubmitting={isSubmitting}
      onSubmit={submit}
      footer={
        <Link href="/register" replace style={styles.link}>
          Chưa có tài khoản? Đăng ký
        </Link>
      }
    >
      <Field
        label="Email"
        placeholder="ban@example.com"
        autoCapitalize="none"
        autoComplete="email"
        autoCorrect={false}
        keyboardType="email-address"
        value={email}
        onChangeText={setEmail}
      />
      <Field
        label="Mật khẩu"
        placeholder="Nhập mật khẩu"
        autoCapitalize="none"
        autoComplete="current-password"
        secureTextEntry
        value={password}
        onChangeText={setPassword}
        onSubmitEditing={submit}
      />
    </AuthForm>
  );
}

const styles = StyleSheet.create({
  link: { color: colors.primary, fontSize: 15, fontWeight: '600', padding: 8 },
});
