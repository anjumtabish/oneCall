import { getDb } from './db.js';
import { sendSms } from './sms.js';

const today = () => new Date().toISOString().slice(0, 10);

export function registerRoutes(app) {
  // Create token
  app.post('/api/tokens', (req, res) => {
    const db = getDb();
    const { patientName, mobile, doctor } = req.body;
    if (!patientName?.trim() || !mobile?.trim() || !doctor?.trim()) {
      return res.status(400).json({ error: 'Patient name, mobile, doctor required' });
    }
    const date = today();
    const next = db.prepare(
      `SELECT COALESCE(MAX(token_number), 0) + 1 AS n FROM tokens WHERE date = ?`
    ).get(date);
    const tokenNumber = next.n;
    const run = db.prepare(
      `INSERT INTO tokens (date, token_number, patient_name, mobile, visit_type, doctor, status, appointment_time)
       VALUES (?, ?, ?, ?, ?, ?, 'waiting', '')`
    ).run(date, tokenNumber, patientName.trim(), mobile.trim(), doctor.trim(), doctor.trim());
    const id = run.lastInsertRowid;
    sendSms(mobile.trim(), `Your token: ${tokenNumber}. OneCall Clinic.`, {
      tokenId: id,
      eventType: 'created',
    }).catch(() => {});
    res.json({ id, date, tokenNumber, status: 'waiting' });
  });

  // Queue (today's tokens)
  app.get('/api/tokens', (req, res) => {
    const db = getDb();
    const rows = db.prepare(
      `SELECT id, date, token_number, patient_name, mobile, visit_type, doctor, status, appointment_time, created_at
       FROM tokens WHERE date = ? ORDER BY token_number ASC`
    ).all(today());
    res.json(rows);
  });

  // Update token (status dropdown, appointment time)
  app.patch('/api/tokens/:id', (req, res) => {
    const db = getDb();
    const id = Number(req.params.id);
    const { status, appointment_time: appointmentTime } = req.body || {};
    const updates = [];
    const params = [];
    if (status === 'waiting' || status === 'completed') {
      updates.push('status = ?');
      params.push(status);
    }
    if (typeof appointmentTime === 'string') {
      updates.push('appointment_time = ?');
      params.push(appointmentTime.trim());
    }
    if (updates.length === 0) return res.status(400).json({ error: 'Nothing to update' });
    params.push(id, today());
    const r = db.prepare(
      `UPDATE tokens SET ${updates.join(', ')} WHERE id = ? AND date = ?`
    ).run(...params);
    if (r.changes === 0) return res.status(404).json({ error: 'Token not found' });
    res.json({ ok: true });
  });

  // WhatsApp: Hello {name}, appointment with Dr X, Token No, Expected time, – OneCall
  app.post('/api/tokens/:id/send-whatsapp', (req, res) => {
    const db = getDb();
    const id = Number(req.params.id);
    const row = db.prepare(
      `SELECT mobile, token_number, patient_name, appointment_time, doctor FROM tokens WHERE id = ? AND date = ?`
    ).get(id, today());
    if (!row) return res.status(404).json({ error: 'Token not found' });
    const time = (row.appointment_time || '').trim() || '—';
    const doctorName = (row.doctor || '').trim() || 'Doctor';
    const text = req.body?.message ?? [
      `Hello ${row.patient_name}`,
      `Your  appointment with  ${doctorName} is confirmed.`,
      `Token No: ${row.token_number}`,
      `Expected time: ${time}`,
      '',
      '– OneCall',
    ].join('\n');
    const phone = row.mobile.replace(/\D/g, '');
    const num = phone.length === 10 ? '91' + phone : phone.startsWith('91') ? phone : '91' + phone;
    const url = `https://web.whatsapp.com/send?phone=${num}&text=${encodeURIComponent(text)}`;
    res.json({ url });
  });
}
