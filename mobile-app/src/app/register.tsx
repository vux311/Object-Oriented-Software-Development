import { useState } from 'react';
import { StyleSheet } from 'react-native';
import { Link } from 'expo-router';

import { AuthForm, Field } from '../components/AuthForm';
import { useAuth } from '../context/auth';
import { useSubmit } from '../hooks/useSubmit';
import { colors } from '../theme';

// Theo RegisterDto của backend.
const MIN_PASSWORD_LENGTH = 6;

export default function RegisterScreen() {
  const { signUp } = useAuth();
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');

  const validate = () => {
    if (!fullName.trim() || !phone.trim() || !email.trim()) return 'Vui lòng nhập đủ thông tin.';
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) return 'Email không hợp lệ.';
    if (password.length < MIN_PASSWORD_LENGTH) {
      return `Mật khẩu cần ít nhất ${MIN_PASSWORD_LENGTH} ký tự.`;
    }
    if (password !== confirm) return 'Mật khẩu nhập lại không khớp.';
    return null;
  };
  const { error, isSubmitting, submit } = useSubmit(validate, () =>
    signUp({ fullName, phone, email, password }),
  );

  return (
    <AuthForm
      subtitle="Tạo tài khoản chủ nhà yến"
      error={error}
      submitLabel="Đăng ký"
      isSubmitting={isSubmitting}
      onSubmit={submit}
      footer={
        <Link href="/login" replace style={styles.link}>
          Đã có tài khoản? Đăng nhập
        </Link>
      }
    >
      <Field label="Họ và tên" autoComplete="name" value={fullName} onChangeText={setFullName} />
      <Field
        label="Số điện thoại"
        autoComplete="tel"
        keyboardType="phone-pad"
        value={phone}
        onChangeText={setPhone}
      />
      <Field
        label="Email"
        autoCapitalize="none"
        autoComplete="email"
        autoCorrect={false}
        keyboardType="email-address"
        value={email}
        onChangeText={setEmail}
      />
      <Field
        label="Mật khẩu"
        autoCapitalize="none"
        autoComplete="new-password"
        secureTextEntry
        value={password}
        onChangeText={setPassword}
      />
      <Field
        label="Nhập lại mật khẩu"
        autoCapitalize="none"
        autoComplete="new-password"
        secureTextEntry
        value={confirm}
        onChangeText={setConfirm}
        onSubmitEditing={submit}
      />
    </AuthForm>
  );
}

const styles = StyleSheet.create({
  link: { color: colors.primary, fontSize: 15, fontWeight: '600', padding: 8 },
});
