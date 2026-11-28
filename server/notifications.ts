import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import nodemailer from 'nodemailer';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');
const dataDir = path.resolve(rootDir, 'data');
const bookingsFilePath = path.resolve(dataDir, 'bookings.json');
const configFilePath = path.resolve(dataDir, 'notifications_config.json');

if (
  !bookingsFilePath.startsWith(dataDir + path.sep) ||
  !configFilePath.startsWith(dataDir + path.sep)
) {
  throw new Error('Invalid notification storage path configuration.');
}

if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true, mode: 0o700 });
}

export type BookingStatus = 'new' | 'contacted' | 'confirmed' | 'archived';

export interface BookingInquiry {
  id: string;
  bookingId?: string;
  name: string;
  email: string;
  phone?: string;
  tourTitle?: string;
  tourSlug?: string;
  date?: string;
  travelers?: string;
  notes?: string;
  createdAt: string;
  source?: string;
  status?: BookingStatus;
  emailSent?: boolean;
  emailRecipient?: string;
  emailDetails?: string;
  telegramSent?: boolean;
  telegramDetails?: string;
}

export interface NotificationSettings {
  telegramBotToken?: string;
  telegramChatId?: string;
  notificationEmail?: string;
  smtpHost?: string;
  smtpPort?: number;
  smtpUser?: string;
  smtpPass?: string;
  smtpSecure?: boolean;
}

// Keep any runtime-entered sensitive secrets strictly in memory (never written to disk files)
let runtimeSecrets: { telegramBotToken: string; smtpPass: string } = {
  telegramBotToken: '',
  smtpPass: '',
};

function stripCrlf(value: string): string {
  return value.replace(/[\r\n\0]+/g, ' ').trim();
}

function isValidTelegramToken(token: string): boolean {
  return /^\d{5,15}:[A-Za-z0-9_-]{20,100}$/.test(token.trim());
}

/**
 * Loads non-secret notification settings from disk and secrets strictly from process.env / memory
 */
export function getNotificationSettings(): NotificationSettings {
  let fileConfig: Partial<NotificationSettings> = {};
  try {
    if (fs.existsSync(configFilePath)) {
      fileConfig = JSON.parse(fs.readFileSync(configFilePath, 'utf-8'));
    }
  } catch (err) {
    console.error('Failed reading notifications_config.json:', err);
  }

  return {
    telegramBotToken: (process.env.TELEGRAM_BOT_TOKEN || '').trim() || runtimeSecrets.telegramBotToken || '',
    telegramChatId: (process.env.TELEGRAM_CHAT_ID || '').trim() || fileConfig.telegramChatId || '',
    notificationEmail:
      (process.env.NOTIFICATION_EMAIL || '').trim() ||
      fileConfig.notificationEmail ||
      'info@genuineegypte.com, kemethurghada.ag@gmail.com',
    smtpHost: (process.env.SMTP_HOST || '').trim() || fileConfig.smtpHost || '',
    smtpPort: parseInt(process.env.SMTP_PORT || String(fileConfig.smtpPort || 587), 10) || 587,
    smtpUser: (process.env.SMTP_USER || '').trim() || fileConfig.smtpUser || '',
    smtpPass: (process.env.SMTP_PASS || '').trim() || runtimeSecrets.smtpPass || '',
    smtpSecure: process.env.SMTP_SECURE === 'true' || Boolean(fileConfig.smtpSecure),
  };
}

/**
 * Save non-secret notification configuration to disk; keep tokens/passwords in memory only
 */
export function saveNotificationSettings(settings: Partial<NotificationSettings>): NotificationSettings {
  const current = getNotificationSettings();

  if (typeof settings.telegramBotToken === 'string' && settings.telegramBotToken.trim()) {
    runtimeSecrets.telegramBotToken = settings.telegramBotToken.trim().slice(0, 200);
  }
  if (typeof settings.smtpPass === 'string' && settings.smtpPass.trim()) {
    runtimeSecrets.smtpPass = settings.smtpPass.trim().slice(0, 200);
  }

  const nonSecretConfig = {
    telegramChatId:
      typeof settings.telegramChatId === 'string'
        ? stripCrlf(settings.telegramChatId).slice(0, 80)
        : current.telegramChatId || '',
    notificationEmail:
      typeof settings.notificationEmail === 'string'
        ? stripCrlf(settings.notificationEmail).slice(0, 320)
        : current.notificationEmail || 'info@genuineegypte.com, kemethurghada.ag@gmail.com',
    smtpHost:
      typeof settings.smtpHost === 'string'
        ? stripCrlf(settings.smtpHost).slice(0, 160)
        : current.smtpHost || '',
    smtpPort:
      Number.isFinite(Number(settings.smtpPort)) && Number(settings.smtpPort) > 0
        ? Math.min(65535, Math.max(1, Number(settings.smtpPort)))
        : current.smtpPort || 587,
    smtpUser:
      typeof settings.smtpUser === 'string'
        ? stripCrlf(settings.smtpUser).slice(0, 160)
        : current.smtpUser || '',
    smtpSecure:
      typeof settings.smtpSecure === 'boolean' ? settings.smtpSecure : Boolean(current.smtpSecure),
  };

  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true, mode: 0o700 });
  }
  fs.writeFileSync(configFilePath, JSON.stringify(nonSecretConfig, null, 2), {
    encoding: 'utf-8',
    mode: 0o600,
  });

  return getNotificationSettings();
}

/**
 * Persist booking inquiry record to disk (bounded to latest 500 records)
 */
export function saveBookingRecord(booking: BookingInquiry): void {
  try {
    let list = getAllBookings();
    list.unshift({ ...booking, status: booking.status || 'new' });
    if (list.length > 500) list = list.slice(0, 500);
    fs.writeFileSync(bookingsFilePath, JSON.stringify(list, null, 2), {
      encoding: 'utf-8',
      mode: 0o600,
    });
  } catch (err) {
    console.error('Failed to save booking inquiry to disk:', err);
  }
}

export function getAllBookings(): BookingInquiry[] {
  try {
    if (fs.existsSync(bookingsFilePath)) {
      const parsed = JSON.parse(fs.readFileSync(bookingsFilePath, 'utf-8'));
      return Array.isArray(parsed) ? parsed : [];
    }
  } catch (err) {
    console.error('Failed to load bookings:', err);
  }
  return [];
}

export function updateBookingStatus(id: string, status: BookingStatus): BookingInquiry | null {
  const list = getAllBookings();
  const idx = list.findIndex((b) => b.id === id);
  if (idx === -1) return null;
  list[idx] = { ...list[idx], status };
  fs.writeFileSync(bookingsFilePath, JSON.stringify(list, null, 2), {
    encoding: 'utf-8',
    mode: 0o600,
  });
  return list[idx];
}

export function deleteBookingRecord(id: string): boolean {
  const list = getAllBookings();
  const next = list.filter((b) => b.id !== id);
  if (next.length === list.length) return false;
  fs.writeFileSync(bookingsFilePath, JSON.stringify(next, null, 2), {
    encoding: 'utf-8',
    mode: 0o600,
  });
  return true;
}

/**
 * Send booking inquiry to Telegram Bot
 */
export async function sendTelegramNotification(
  booking: BookingInquiry,
  customSettings?: NotificationSettings
): Promise<{ success: boolean; details: string }> {
  const settings = customSettings || getNotificationSettings();
  const token = (settings.telegramBotToken || '').trim();
  const chatId = (settings.telegramChatId || '').trim();

  if (!token || !chatId) {
    return { success: false, details: 'Telegram bot token or chat ID is not configured.' };
  }
  if (!isValidTelegramToken(token)) {
    return { success: false, details: 'Invalid Telegram bot token format.' };
  }

  const safeSlug = booking.tourSlug ? encodeURIComponent(booking.tourSlug) : '';
  const tourUrl = safeSlug
    ? `https://genuineegypte.com/booking/${safeSlug}/`
    : 'https://genuineegypte.com/tours';

  const safeEmail = escapeHtml(booking.email || 'Not provided');
  const safePhone = escapeHtml(booking.phone || 'Not provided');

  const telegramMessage = `
🏛️ <b>NEW BOOKING INQUIRY — Genuine Egypte</b>
━━━━━━━━━━━━━━━━━━━━━
📋 <b>Booking ID:</b> <code>${escapeHtml(booking.id)}</code>
👤 <b>Guest Name:</b> ${escapeHtml(booking.name)}
📧 <b>Email:</b> ${booking.email ? `<a href="mailto:${safeEmail}">${safeEmail}</a>` : '<i>Not provided</i>'}
📞 <b>Phone / WhatsApp:</b> ${booking.phone ? `<a href="tel:${safePhone}">${safePhone}</a>` : '<i>Not provided</i>'}
🗺️ <b>Tour:</b> <a href="${tourUrl}">${escapeHtml(booking.tourTitle || 'Tailor-Made Tour')}</a>
📅 <b>Preferred Date:</b> ${escapeHtml(booking.date || 'Flexible')}
👥 <b>Travelers:</b> ${escapeHtml(booking.travelers || '2 Travelers')}

📝 <b>Notes / Special Requests:</b>
${escapeHtml(booking.notes || 'None specified')}

⏰ <b>Received At:</b> ${escapeHtml(booking.createdAt)}
🌐 <b>Origin:</b> ${escapeHtml(booking.source || 'Website')}
━━━━━━━━━━━━━━━━━━━━━
⚡ <i>Reply promptly via WhatsApp or email to confirm luxury arrangements.</i>
`.trim();

  try {
    const response = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: chatId,
        text: telegramMessage,
        parse_mode: 'HTML',
        disable_web_page_preview: false,
      }),
    });

    const data = await response.json();
    if (data.ok) {
      return { success: true, details: `Delivered to Telegram chat ${chatId}` };
    }
    return { success: false, details: data.description || 'Telegram API returned an error' };
  } catch (err: any) {
    return { success: false, details: err?.message || 'Network error reaching Telegram API' };
  }
}

/**
 * Test Telegram bot connection with a ping message
 */
export async function testTelegramBot(
  token: string,
  chatId: string
): Promise<{ success: boolean; message: string }> {
  const cleanToken = (token || '').trim();
  const cleanChatId = (chatId || '').trim();

  if (!cleanToken || !cleanChatId) {
    return { success: false, message: 'Telegram Bot Token and Chat ID are required.' };
  }
  if (!isValidTelegramToken(cleanToken)) {
    return { success: false, message: 'Invalid Telegram Bot Token format.' };
  }

  try {
    const testText = `
🏛️ <b>Genuine Egypte — Telegram Connection Test</b>
━━━━━━━━━━━━━━━━━━━━━
✅ <b>Bot Integration is Active!</b>
You will receive all direct travel inquiries and booking requests here in real-time.

⏰ <b>Time:</b> ${new Date().toISOString()}
📍 <b>Office:</b> 44 Khaled Ibn Al Waleed Street, Luxor, Egypt
━━━━━━━━━━━━━━━━━━━━━
`.trim();

    const response = await fetch(`https://api.telegram.org/bot${cleanToken}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: cleanChatId,
        text: testText,
        parse_mode: 'HTML',
      }),
    });

    const data = await response.json();
    if (data.ok) {
      return { success: true, message: 'Test message sent successfully to your Telegram bot!' };
    }
    return { success: false, message: data.description || 'Telegram API error' };
  } catch (err: any) {
    return { success: false, message: err?.message || 'Connection error' };
  }
}

/**
 * Send automated email notification to Genuine Egypte team
 */
export async function sendEmailNotification(
  booking: BookingInquiry,
  customSettings?: NotificationSettings
): Promise<{ success: boolean; details: string; recipient: string }> {
  const settings = customSettings || getNotificationSettings();
  const recipient = stripCrlf(
    settings.notificationEmail || 'info@genuineegypte.com, kemethurghada.ag@gmail.com'
  );

  const safeSubjectTour = stripCrlf(booking.tourTitle || 'Egypt Tour');
  const safeSubjectName = stripCrlf(booking.name);
  const subject = `[New Booking Inquiry #${stripCrlf(booking.id)}] ${safeSubjectTour} - ${safeSubjectName}`;

  const safeEmailAttr = escapeHtml(stripCrlf(booking.email || ''));
  const safePhoneAttr = escapeHtml(stripCrlf(booking.phone || ''));

  const htmlBody = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <title>New Booking Inquiry</title>
</head>
<body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #f6f3ee; color: #1c1917; margin: 0; padding: 24px;">
  <div style="max-width: 600px; margin: 0 auto; background: #ffffff; border-radius: 12px; overflow: hidden; border: 1px solid #e7e5e4;">
    <div style="background: #1c1917; padding: 24px; text-align: center; border-bottom: 3px solid #d97706;">
      <h1 style="margin: 0; color: #ffffff; font-size: 20px;">GENUINE EGYPTE</h1>
      <p style="margin: 4px 0 0; color: #fbbf24; font-size: 12px; letter-spacing: 1.5px;">LUXURY NILE EXPEDITIONS &amp; CULTURAL TOURS</p>
    </div>
    <div style="padding: 24px;">
      <p style="font-size: 12px; color: #92400e; font-weight: 600;">Direct Website Inquiry • Reference #${escapeHtml(booking.id)}</p>
      <table style="width: 100%; border-collapse: collapse; margin-bottom: 16px;">
        <tr><td style="padding: 8px 0; color: #78716c;">Lead Guest:</td><td style="padding: 8px 0; font-weight: 600;">${escapeHtml(booking.name)}</td></tr>
        <tr><td style="padding: 8px 0; color: #78716c;">Email:</td><td style="padding: 8px 0;"><a href="mailto:${safeEmailAttr}">${safeEmailAttr || 'Not provided'}</a></td></tr>
        <tr><td style="padding: 8px 0; color: #78716c;">Phone / WhatsApp:</td><td style="padding: 8px 0;"><a href="tel:${safePhoneAttr}">${safePhoneAttr || 'Not provided'}</a></td></tr>
        <tr><td style="padding: 8px 0; color: #78716c;">Tour:</td><td style="padding: 8px 0; font-weight: 600;">${escapeHtml(booking.tourTitle || 'Tailor-Made Egyptian Journey')}</td></tr>
        <tr><td style="padding: 8px 0; color: #78716c;">Date:</td><td style="padding: 8px 0;">${escapeHtml(booking.date || 'Flexible')}</td></tr>
        <tr><td style="padding: 8px 0; color: #78716c;">Travelers:</td><td style="padding: 8px 0;">${escapeHtml(booking.travelers || '2 Travelers')}</td></tr>
      </table>
      <p style="font-size: 12px; text-transform: uppercase; color: #78716c;">Guest Notes:</p>
      <div style="background: #fafaf9; border-left: 3px solid #d97706; padding: 12px 16px; white-space: pre-wrap;">${escapeHtml(booking.notes || 'No special requests specified.')}</div>
    </div>
  </div>
</body>
</html>
`.trim();

  const textBody = `
NEW BOOKING INQUIRY — GENUINE EGYPTE
Reference ID: ${booking.id}
------------------------------------------
Lead Guest: ${booking.name}
Email: ${booking.email || 'N/A'}
Phone/WhatsApp: ${booking.phone || 'N/A'}
Tour: ${booking.tourTitle || 'Tailor-Made Tour'}
Preferred Date: ${booking.date || 'Flexible'}
Travelers: ${booking.travelers || '2 Travelers'}
Received: ${booking.createdAt}

Notes:
${booking.notes || 'None'}
`.trim();

  if (settings.smtpHost && settings.smtpUser && settings.smtpPass) {
    try {
      const transporter = nodemailer.createTransport({
        host: settings.smtpHost,
        port: settings.smtpPort || 587,
        secure: settings.smtpSecure || false,
        auth: {
          user: settings.smtpUser,
          pass: settings.smtpPass,
        },
      });

      const replyToClean = booking.email ? stripCrlf(booking.email) : undefined;
      const info = await transporter.sendMail({
        from: `"Genuine Egypte" <${stripCrlf(settings.smtpUser)}>`,
        to: recipient,
        ...(replyToClean ? { replyTo: replyToClean } : {}),
        subject,
        text: textBody,
        html: htmlBody,
      });

      return { success: true, details: `Delivered via SMTP (${info.messageId})`, recipient };
    } catch (err: any) {
      return { success: false, details: `SMTP error: ${err.message}`, recipient };
    }
  }

  return {
    success: true,
    details: `Inquiry saved. Configure SMTP_HOST, SMTP_USER, and SMTP_PASS in Settings -> Secrets to enable live SMTP dispatch.`,
    recipient,
  };
}

function escapeHtml(text: string): string {
  return String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}
