#!/usr/bin/env node
// Gửi tin nhắn cảnh báo mẫu qua Telegram Bot API.
// Cách dùng:
//   TELEGRAM_BOT_TOKEN=xxx TELEGRAM_CHAT_ID=yyy npm run telegram:test
// Hoặc tạo file .env (đã có trong .gitignore) rồi: node --env-file=.env scripts/send-telegram-test.mjs

const token = process.env.TELEGRAM_BOT_TOKEN;
const chatId = process.env.TELEGRAM_CHAT_ID;
const text = process.argv[2] ?? '⚠️ Cảnh báo mẫu từ SwiftletCare';

export async function sendTelegramAlert(botToken, chat, message) {
  const res = await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ chat_id: chat, text: message }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.ok) {
    throw new Error(`Telegram API lỗi ${res.status}: ${data.description ?? 'không rõ'}`);
  }
  return data.result;
}

if (!token || !chatId) {
  console.error('Thiếu biến môi trường TELEGRAM_BOT_TOKEN hoặc TELEGRAM_CHAT_ID. Xem .env.example');
  process.exit(1);
}

try {
  const msg = await sendTelegramAlert(token, chatId, text);
  console.log(`Đã gửi thành công (message_id=${msg.message_id}) tới chat ${chatId}`);
} catch (err) {
  console.error(err.message);
  process.exit(1);
}
