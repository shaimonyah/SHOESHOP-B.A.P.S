import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api from '../api';
import { useAuthStore } from '../store/authStore';
import Shell from '../components/Shell';
import Notice from '../components/Notice';
import { getError } from '../utils/helpers';
import { mergeGuestCart } from '../utils/cart';

export default function Register() {
  const [form, setForm] = useState({ full_name: '', email: '', phone: '', password: '' }); const [error, setError] = useState(''); const [busy, setBusy] = useState(false); const setAuth = useAuthStore((s) => s.setAuth); const navigate = useNavigate();
  const submit = async (e) => { e.preventDefault(); setBusy(true); setError(''); try { const { data } = await api.post('/auth/register', form); setAuth(data.token, data.user); await mergeGuestCart(); navigate('/checkout'); } catch (err) { setError(getError(err)); } finally { setBusy(false); } };
  return <Shell><div className="auth-card"><span className="eyebrow">JOIN THE B.A.P.S. COMMUNITY</span><h1>Create account</h1><p>Save your details and keep track of your orders.</p><Notice type="error">{error}</Notice><form onSubmit={submit} className="form-stack"><label>Full name<input className="field-input" required minLength="2" value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })}/></label><label>Email<input className="field-input" type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })}/></label><label>Phone number <span className="muted">(optional)</span><input className="field-input" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })}/></label><label>Password <span className="muted">(at least 8 characters)</span><input className="field-input" type="password" required minLength="8" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })}/></label><button className="btn primary full" disabled={busy}>{busy ? 'Creating…' : 'Create account'}</button></form><p className="auth-switch">Already registered? <Link to="/login">Sign in</Link></p></div></Shell>;
}
