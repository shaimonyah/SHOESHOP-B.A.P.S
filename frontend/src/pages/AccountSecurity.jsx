import React, { useState } from 'react';
import api from '../api';
import Notice from '../components/Notice';
import Shell from '../components/Shell';
import { getError } from '../utils/helpers';

export default function AccountSecurity() {
  const [form, setForm] = useState({ current_password: '', new_password: '' });
  const [error, setError] = useState(''); const [message, setMessage] = useState(''); const [busy, setBusy] = useState(false);
  const submit = async (e) => { e.preventDefault(); setError(''); setMessage(''); setBusy(true); try { const { data } = await api.post('/auth/change-password', form); setMessage(data.message); setForm({ current_password: '', new_password: '' }); } catch (e) { setError(getError(e)); } finally { setBusy(false); } };
  return <Shell><div className="auth-card"><span className="eyebrow">ACCOUNT SECURITY</span><h1>Change password</h1><p>Use a new password that is at least 8 characters long.</p><Notice type="error">{error}</Notice><Notice type="success">{message}</Notice><form onSubmit={submit} className="form-stack"><label>Current password<input className="field-input" type="password" required value={form.current_password} onChange={(e) => setForm({ ...form, current_password: e.target.value })}/></label><label>New password<input className="field-input" type="password" required minLength="8" value={form.new_password} onChange={(e) => setForm({ ...form, new_password: e.target.value })}/></label><button className="btn primary full" disabled={busy}>{busy ? 'Saving…' : 'Change password'}</button></form></div></Shell>;
}
