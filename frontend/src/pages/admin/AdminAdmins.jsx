import React, { useEffect, useState } from 'react';
import { Plus } from 'lucide-react';
import api from '../../api';
import AdminTitle from '../../components/AdminTitle';
import Notice from '../../components/Notice';
import { getError } from '../../utils/helpers';

export default function AdminAdmins() {
  const [rows, setRows] = useState([]); const [form, setForm] = useState({ full_name: '', email: '', password: '' }); const [error, setError] = useState(''); const [message, setMessage] = useState('');
  const load = () => api.get('/admin/admins').then((r) => setRows(r.data)).catch((e) => setError(getError(e)));
  useEffect(() => { load(); }, []);
  const submit = async (e) => { e.preventDefault(); setError(''); try { await api.post('/admin/admins', form); setForm({ full_name: '', email: '', password: '' }); setMessage('Admin account created.'); load(); } catch (e) { setError(getError(e)); } };
  const change = async (id, status) => { try { await api.patch(`/admin/admins/${id}/status`, { account_status: status }); load(); } catch (e) { setError(getError(e)); } };
  return <><AdminTitle title="Admin accounts" description="Create additional administrator accounts with the same management access."/><Notice type="error">{error}</Notice><Notice type="success">{message}</Notice><div className="admin-panel"><h2>Create admin account</h2><form className="admin-form" onSubmit={submit}><label>Full name<input className="field-input" required value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })}/></label><label>Email<input className="field-input" type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })}/></label><label>Password <small className="muted">(8 characters minimum)</small><input className="field-input" type="password" required minLength="8" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })}/></label><div><button className="btn primary">Create admin <Plus size={16}/></button></div></form></div><div className="admin-panel"><div className="table-wrap"><table><thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Status</th><th></th></tr></thead><tbody>{rows.map((u) => <tr key={u.user_id}><td>{u.full_name}</td><td>{u.email}</td><td>{u.role}</td><td>{u.account_status}</td><td>{u.role === 'admin' && <button className="btn small outline" onClick={() => change(u.user_id, u.account_status === 'active' ? 'inactive' : 'active')}>{u.account_status === 'active' ? 'Deactivate' : 'Activate'}</button>}</td></tr>)}</tbody></table></div></div></>;
}
