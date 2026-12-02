import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../api';
import Notice from '../components/Notice';
import Shell from '../components/Shell';
import { getError } from '../utils/helpers';

export default function ForgotPassword() {
  const [email, setEmail] = useState(''); const [message, setMessage] = useState(''); const [error, setError] = useState(''); const [busy, setBusy] = useState(false);
  const submit = async (e) => { e.preventDefault(); setBusy(true); setError(''); setMessage(''); try { const { data } = await api.post('/auth/forgot-password', { email }); setMessage(data.message); } catch (err) { setError(getError(err)); } finally { setBusy(false); } };
  return <Shell><div className="auth-card"><span className="eyebrow">ACCOUNT RECOVERY</span><h1>Forgot password?</h1><p>Enter the Gmail address registered to your account. If it exists, we will send a reset link.</p><Notice type="error">{error}</Notice><Notice type="success">{message}</Notice><form onSubmit={submit} className="form-stack"><label>Email address<input className="field-input" type="email" required value={email} onChange={(e) => setEmail(e.target.value)}/></label><button className="btn primary full" disabled={busy}>{busy ? 'Sending…' : 'Send reset link'}</button></form><p className="auth-switch"><Link to="/login">Back to sign in</Link></p></div></Shell>;
}
