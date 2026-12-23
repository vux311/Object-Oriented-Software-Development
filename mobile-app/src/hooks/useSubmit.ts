import { useState } from 'react';

import { toMessage } from '../api/client';

/** Chạy một thao tác gửi form: chặn bấm hai lần và giữ thông báo lỗi. */
export function useSubmit(validate: () => string | null, action: () => Promise<void>) {
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const submit = async () => {
    if (isSubmitting) return;
    const invalid = validate();
    setError(invalid);
    if (invalid) return;
    setIsSubmitting(true);
    try {
      await action();
    } catch (e) {
      setError(toMessage(e));
    } finally {
      setIsSubmitting(false);
    }
  };

  return { error, isSubmitting, submit };
}
