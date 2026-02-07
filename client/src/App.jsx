import { useState, useEffect, useCallback } from 'react';

const API = '/api';

export default function App() {
  const [tokens, setTokens] = useState([]);
  const [form, setForm] = useState({ patientName: '', mobile: '', doctor: '' });
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');

  const fetchTokens = useCallback(async () => {
    const res = await fetch(`${API}/tokens`);
    if (res.ok) setTokens(await res.json());
  }, []);

  useEffect(() => {
    fetchTokens();
    const t = setInterval(fetchTokens, 5000);
    return () => clearInterval(t);
  }, [fetchTokens]);

  async function handleSubmit(e) {
    e.preventDefault();
    setLoading(true);
    setMessage('');
    try {
      const res = await fetch(`${API}/tokens`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          patientName: form.patientName,
          mobile: form.mobile,
          doctor: form.doctor,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed');
      setForm({ patientName: '', mobile: '', doctor: '' });
      setMessage(`Token #${data.tokenNumber} created`);
      fetchTokens();
    } catch (err) {
      setMessage(err.message || 'Error');
    } finally {
      setLoading(false);
    }
  }

  async function patchToken(id, body) {
    setTokens((prev) =>
      prev.map((t) => (t.id === id ? { ...t, ...body } : t))
    );
    const res = await fetch(`${API}/tokens/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    if (!res.ok) fetchTokens();
  }

  const [appointmentEdit, setAppointmentEdit] = useState({});
  const [whatsappSending, setWhatsappSending] = useState(null);
  async function sendWhatsApp(id) {
    setWhatsappSending(id);
    setMessage('');
    try {
      const res = await fetch(`${API}/tokens/${id}/send-whatsapp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed');
      if (data.url) window.open(data.url, '_blank');
      setMessage('WhatsApp tab opened.');
    } catch (err) {
      setMessage(err.message || 'Error');
    } finally {
      setWhatsappSending(null);
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 p-6">
      <div className="mx-auto max-w-4xl">
        <h1 className="mb-6 text-2xl font-bold text-slate-800">OneCall Clinic Desk</h1>

        <form onSubmit={handleSubmit} className="mb-8 rounded-xl bg-white p-6 shadow-sm">
          <div className="grid gap-4 sm:grid-cols-4">
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-600">Patient Name</label>
              <input
                type="text"
                value={form.patientName}
                onChange={(e) => setForm((f) => ({ ...f, patientName: e.target.value }))}
                className="w-full rounded border border-slate-300 px-3 py-2"
                required
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-600">Mobile</label>
              <input
                type="tel"
                value={form.mobile}
                onChange={(e) => setForm((f) => ({ ...f, mobile: e.target.value }))}
                className="w-full rounded border border-slate-300 px-3 py-2"
                required
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-600">Doctor</label>
              <select
                value={form.doctor}
                onChange={(e) => setForm((f) => ({ ...f, doctor: e.target.value }))}
                className="w-full rounded border border-slate-300 px-3 py-2"
              >
                <option value="">Select Doctor</option>
                <option value="Dr Varsha Sinha">Dr Varsha Sinha</option>
                <option value="Dr Obaid Ali">Dr Obaid Ali</option>
                <option value="Dr Dilshad Anjum">Dr Dilshad Anjum</option>
              </select>
            </div>
            <div className="flex items-end">
              <button
                type="submit"
                disabled={loading}
                className="w-full rounded bg-emerald-600 px-4 py-2 font-medium text-white hover:bg-emerald-700 disabled:opacity-50"
              >
                {loading ? '...' : 'Add Token'}
              </button>
            </div>
          </div>
          {message && (
            <p className={`mt-3 text-sm ${message.startsWith('Token') ? 'text-emerald-600' : 'text-red-600'}`}>
              {message}
            </p>
          )}
        </form>

        <h2 className="mb-4 text-lg font-semibold text-slate-700">Today&apos;s Queue</h2>

        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-100">
              <tr>
                <th className="px-4 py-3 font-medium">#</th>
                <th className="px-4 py-3 font-medium">Name</th>
                <th className="px-4 py-3 font-medium">Mobile</th>
                <th className="px-4 py-3 font-medium">Doctor</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium">Appointment time</th>
                <th className="px-4 py-3 font-medium">WhatsApp</th>
              </tr>
            </thead>
            <tbody>
              {tokens.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                    No tokens today. Add one above.
                  </td>
                </tr>
              )}
              {tokens.map((t) => (
                <tr
                  key={t.id}
                  className={`border-t border-slate-100 ${t.status === 'completed' ? 'bg-emerald-50/60' : ''}`}
                >
                  <td className="px-4 py-2 font-mono font-semibold">{t.token_number}</td>
                  <td className="px-4 py-2">{t.patient_name}</td>
                  <td className="px-4 py-2">{t.mobile}</td>
                  <td className="px-4 py-2">{t.doctor || t.visit_type || '—'}</td>
                  <td className="px-4 py-2">
                    <select
                      value={t.status === 'waiting' || t.status === 'completed' ? t.status : 'waiting'}
                      onChange={(e) => patchToken(t.id, { status: e.target.value })}
                      className={`rounded border px-2 py-1 text-sm font-medium ${
                        t.status === 'completed'
                          ? 'border-emerald-300 bg-emerald-100 text-emerald-800'
                          : 'border-slate-300 bg-white'
                      }`}
                    >
                      <option value="waiting">Waiting</option>
                      <option value="completed">Completed</option>
                    </select>
                  </td>
                  <td className="px-4 py-2">
                    <input
                      type="text"
                      placeholder="e.g. 10:30 AM"
                      value={appointmentEdit[t.id] !== undefined ? appointmentEdit[t.id] : (t.appointment_time ?? '')}
                      onChange={(e) => setAppointmentEdit((s) => ({ ...s, [t.id]: e.target.value }))}
                      onBlur={(e) => {
                        const v = e.target.value.trim();
                        if (v !== (t.appointment_time ?? '')) patchToken(t.id, { appointment_time: v });
                        setAppointmentEdit((s) => ({ ...s, [t.id]: undefined }));
                      }}
                      className="w-full min-w-[7rem] rounded border border-slate-300 px-2 py-1 text-sm"
                    />
                  </td>
                  <td className="px-4 py-2">
                    <button
                      type="button"
                      onClick={() => sendWhatsApp(t.id)}
                      disabled={whatsappSending === t.id}
                      className={`rounded px-2 py-1 text-xs font-medium text-white disabled:opacity-50 ${
                        t.status === 'completed'
                          ? 'bg-slate-400 hover:bg-slate-500'
                          : 'bg-green-600 hover:bg-green-700'
                      }`}
                    >
                      {whatsappSending === t.id ? '…' : 'Send'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
