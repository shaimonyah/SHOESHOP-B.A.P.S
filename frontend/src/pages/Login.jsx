import React, { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import api from '../api';
import { useAuthStore } from '../store/authStore';
import Shell from '../components/Shell';
import Notice from '../components/Notice';
import { getError } from '../utils/helpers';
import { mergeGuestCart } from '../utils/cart';

export default function Login() {
  const [form, setForm] = useState({ email: '', password: '' }); const [error, setError] = useState(''); const [busy, setBusy] = useState(false); const setAuth = useAuthStore((s) => s.setAuth); const navigate = useNavigate(); const [params] = useSearchParams();
  const submit = async (e) => { e.preventDefault(); setBusy(true); setError(''); try { const { data } = await api.post('/auth/login', form); setAuth(data.token, data.user); if (data.user.role === 'customer') await mergeGuestCart(); navigate(params.get('next') || (['admin','super_admin'].includes(data.user.role) ? '/admin' : '/checkout'), { replace: true }); } catch (err) { setError(getError(err)); } finally { setBusy(false); } };
  return <Shell><div className="auth-card"><span className="eyebrow">WELCOME BACK</span><h1>Sign in</h1><p>Sign in to view your account and orders.</p><Notice type="error">{error}</Notice><form onSubmit={submit} className="form-stack"><label>Email<input className="field-input" type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })}/></label><label>Password<input className="field-input" type="password" required value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })}/></label><button className="btn primary full" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button></form><p className="auth-switch"><Link to="/forgot-password">Forgot your password?</Link></p><p className="auth-switch">New here? <Link to="/register">Create an account</Link></p></div></Shell>;
}
