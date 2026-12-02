import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../api';
import { useAuthStore } from '../store/authStore';
import AddressSelect from '../components/AddressSelect';
import Shell from '../components/Shell';
import Notice from '../components/Notice';
import { getError } from '../utils/helpers';

export default function Profile() {
  const setUser = useAuthStore((s) => s.setUser);
  const [form, setForm] = useState(null); const [error, setError] = useState(''); const [message, setMessage] = useState(''); const [busy, setBusy] = useState(false);
  useEffect(() => { api.get('/auth/me').then(({ data }) => setForm(Object.fromEntries(Object.entries(data.user).map(([key, v]) => [key, v ?? ''])))).catch((e) => setError(getError(e))); }, []);
  const change = (e) => setForm({ ...form, [e.target.name]: e.target.value });
  const submit = async (e) => { e.preventDefault(); setBusy(true); setError(''); setMessage(''); try { const { data } = await api.put('/auth/profile', form); setUser(data.user); setMessage(data.message); } catch (err) { setError(getError(err)); } finally { setBusy(false); } };
  return <Shell><div className="page-heading"><span className="eyebrow">YOUR ACCOUNT</span><h1>My profile</h1><p>Your saved details fill in checkout automatically.</p></div>{!form ? <div className="loading">{error || 'Loading…'}</div> : <form className="checkout-form profile-form" onSubmit={submit}><Notice type="error">{error}</Notice><Notice type="success">{message}</Notice><section className="form-section"><h2>Personal details</h2><div className="form-grid"><label>Full name<input className="field-input" name="full_name" required minLength="2" value={form.full_name} onChange={change}/></label><label>Email<input className="field-input" type="email" name="email" required value={form.email} onChange={change}/></label><label>Phone number<input className="field-input" name="phone" value={form.phone} onChange={change}/></label></div></section><section className="form-section"><h2>Saved address</h2><div className="form-grid address-grid"><AddressSelect prefix="address_" required={false} value={form} onChange={(a) => setForm((f) => ({ ...f, ...a }))}/><label className="span-two">Street address<input className="field-input" name="address_street_address" value={form.address_street_address} onChange={change}/></label><label>Postal code<input className="field-input" name="address_postal_code" value={form.address_postal_code} onChange={change}/></label></div></section><button className="btn primary" disabled={busy}>{busy ? 'Saving…' : 'Save profile'}</button><p className="auth-switch"><Link to="/account/security">Change my password</Link></p></form>}</Shell>;
}
