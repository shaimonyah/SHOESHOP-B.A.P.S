import React, { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import api from '../api';
import Shell from '../components/Shell';
import Notice from '../components/Notice';
import { getError } from '../utils/helpers';

export default function ResetPassword() {
  const [params] = useSearchParams(); const [password, setPassword] = useState(''); const [confirm, setConfirm] = useState(''); const [error, setError] = useState(''); const [message, setMessage] = useState(''); const [busy, setBusy] = useState(false); const navigate = useNavigate();
  const submit = async (e) => { e.preventDefault(); setError(''); setMessage(''); if (password !== confirm) return setError('Passwords do not match.'); setBusy(true); try { const { data } = await api.post('/auth/reset-password', { token: params.get('token'), new_password: password }); setMessage(data.message); setTimeout(() => navigate('/login'), 1800); } catch (err) { setError(getError(err)); } finally { setBusy(false); } };
  return <Shell><div className="auth-card"><span className="eyebrow">ACCOUNT RECOVERY</span><h1>Set a new password</h1><p>Choose a new password with at least 8 characters.</p><Notice type="error">{error}</Notice><Notice type="success">{message}</Notice><form onSubmit={submit} className="form-stack"><label>New password<input className="field-input" type="password" minLength="8" required value={password} onChange={(e) => setPassword(e.target.value)}/></label><label>Confirm new password<input className="field-input" type="password" minLength="8" required value={confirm} onChange={(e) => setConfirm(e.target.value)}/></label><button className="btn primary full" disabled={busy || !params.get('token')}>{busy ? 'Saving…' : 'Reset password'}</button></form>{!params.get('token') && <Notice type="error">This reset link is incomplete. Request a new password reset email.</Notice>}</div></Shell>;
}
