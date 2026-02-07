import { getDb } from './db.js';

// Replace this with real SMS provider (Twilio, etc.) later
export async function sendSms(mobile, message, meta = {}) {
  const log = (success) => {
    getDb().prepare(
      `INSERT INTO sms_logs (token_id, event_type, mobile, payload, success) VALUES (?, ?, ?, ?, ?)`
    ).run(meta.tokenId ?? null, meta.eventType ?? 'unknown', mobile, message, success ? 1 : 0);
  };
  try {
    // TODO: call actual SMS API
    console.log('[SMS]', mobile, message);
    log(true);
    return { ok: true };
  } catch (e) {
    console.error('[SMS error]', e);
    log(false);
    return { ok: false };
  }
}
