import React, { useEffect, useMemo, useState } from 'react';
import { Archive, ChevronLeft, ChevronRight, Eye, RotateCcw, Search, Trash2, X } from 'lucide-react';
import api from '../../api';
import Notice from '../../components/Notice';
import AdminTitle from '../../components/AdminTitle';
import { getError, money } from '../../utils/helpers';

const PAGE_SIZE = 10;
const addressOf = (c) => [c.address_street_address, c.address_barangay, c.address_city, c.address_province, c.address_region, c.address_postal_code].filter(Boolean).join(', ');

export default function AdminCustomers() {
  const [rows, setRows] = useState([]);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [showRecycle, setShowRecycle] = useState(false);
  const [recycleRows, setRecycleRows] = useState([]);
  const [selected, setSelected] = useState(null);

  const load = async () => { try { const { data } = await api.get('/admin/customers'); setRows(data); } catch (e) { setError(getError(e)); } };
  const loadRecycle = async () => { try { const { data } = await api.get('/admin/recycle-bin?type=customer'); setRecycleRows(data); } catch (e) { setError(getError(e)); } };
  useEffect(() => { load(); }, []);
  useEffect(() => { if (showRecycle) loadRecycle(); }, [showRecycle]);

  const filtered = useMemo(() => rows.filter((u) => [u.full_name, u.email, u.phone].join(' ').toLowerCase().includes(search.trim().toLowerCase())), [rows, search]);
  const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const visible = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const change = async (id, status) => {
    try { await api.patch(`/admin/customers/${id}/status`, { account_status: status }); setMessage('Customer account updated.'); await load(); }
    catch (e) { setError(getError(e)); }
  };
  const view = async (id) => {
    try { const { data } = await api.get(`/admin/customers/${id}`); setSelected(data); }
    catch (e) { setError(getError(e)); }
  };
  const archive = async (customer) => {
    if (!window.confirm(`Move ${customer.full_name} to the recycle bin? Their account will be deactivated. You can restore it later.`)) return;
    try { await api.delete(`/admin/customers/${customer.user_id}`); setMessage('Customer moved to the recycle bin.'); await load(); if (showRecycle) await loadRecycle(); if (selected?.customer?.user_id === customer.user_id) setSelected(null); }
    catch (e) { setError(getError(e)); }
  };
  const restore = async (item) => {
    try { await api.post(`/admin/recycle-bin/${item.archive_id}/restore`); setMessage('Customer restored.'); await Promise.all([load(), loadRecycle()]); }
    catch (e) { setError(getError(e)); }
  };

  return <>
    <AdminTitle title="Customers" description="Search customer accounts and view their details and order history." />
    <Notice type="error">{error}</Notice><Notice type="success">{message}</Notice>
    <div className="admin-toolbar record-toolbar"><div className="search-box"><Search size={15}/><input placeholder="Search name, email, or phone…" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }}/></div><button className={`btn ${showRecycle ? 'primary' : 'outline'}`} onClick={() => setShowRecycle((v) => !v)}><Archive size={15}/>{showRecycle ? 'Back to customers' : 'Recycle bin'}</button></div>
    {showRecycle ? <div className="admin-panel"><div className="panel-heading"><h2>Customer recycle bin</h2><span className="muted tiny">Restore an account to return it to the customer list.</span></div><div className="table-wrap"><table><thead><tr><th>Customer</th><th>Email</th><th>Removed on</th><th>Action</th></tr></thead><tbody>{recycleRows.map((r) => <tr key={r.archive_id}><td><b>{r.record_title || `Customer #${r.entity_id}`}</b></td><td>{r.record_subtitle || '—'}</td><td>{new Date(r.archived_at).toLocaleString()}</td><td><button className="btn small outline" onClick={() => restore(r)}><RotateCcw size={14}/> Restore</button></td></tr>)}</tbody></table>{!recycleRows.length && <p className="empty-table">The recycle bin is empty.</p>}</div></div> : <div className="admin-panel"><div className="panel-heading"><h2>Customer list</h2><span className="muted tiny">{filtered.length} customer(s)</span></div><div className="table-wrap"><table><thead><tr><th>Name</th><th>Email</th><th>Phone</th><th>Orders</th><th>Joined</th><th>Account</th><th>Actions</th></tr></thead><tbody>{visible.map((u) => <tr key={u.user_id}><td><b>{u.full_name}</b></td><td>{u.email}</td><td>{u.phone || '—'}</td><td>{u.order_count}</td><td>{new Date(u.created_at).toLocaleDateString()}</td><td><span className={`status-pill ${u.account_status}`}>{u.account_status}</span></td><td><div className="table-actions"><button className="small-icon" title="View customer" onClick={() => view(u.user_id)}><Eye size={15}/></button><button className="btn small outline" onClick={() => change(u.user_id, u.account_status === 'active' ? 'inactive' : 'active')}>{u.account_status === 'active' ? 'Deactivate' : 'Activate'}</button><button className="small-icon danger" title="Move to recycle bin" onClick={() => archive(u)}><Trash2 size={15}/></button></div></td></tr>)}</tbody></table>{!visible.length && <p className="empty-table">No matching customers found.</p>}</div><div className="table-pagination"><small>Showing {filtered.length ? (page - 1) * PAGE_SIZE + 1 : 0}–{Math.min(page * PAGE_SIZE, filtered.length)} of {filtered.length}</small><div><button disabled={page <= 1} onClick={() => setPage((v) => v - 1)}><ChevronLeft size={15}/></button><span>Page {page} of {pages}</span><button disabled={page >= pages} onClick={() => setPage((v) => v + 1)}><ChevronRight size={15}/></button></div></div></div>}

    {selected && <div className="record-modal-backdrop" role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget) setSelected(null); }}><section className="record-modal" role="dialog" aria-modal="true" aria-labelledby="customer-profile-title"><div className="record-modal-head"><div><span className="eyebrow">CUSTOMER PROFILE</span><h2 id="customer-profile-title">{selected.customer.full_name}</h2><small>{selected.customer.email}</small></div><button className="small-icon" onClick={() => setSelected(null)} aria-label="Close profile"><X size={17}/></button></div><div className="waybill-section"><h3>Contact and address</h3><div className="waybill-grid"><div><small>Phone</small><b>{selected.customer.phone || '—'}</b></div><div><small>Account status</small><b>{selected.customer.account_status}</b></div><div className="waybill-grid-wide"><small>Saved address</small><b>{addressOf(selected.customer) || 'No saved address.'}</b></div><div><small>Joined</small><b>{new Date(selected.customer.created_at).toLocaleDateString()}</b></div></div></div><div className="waybill-section"><h3>Recent orders</h3>{selected.orders.length ? selected.orders.map((o) => <div className="customer-order-row" key={o.order_id}><div><b>{o.order_number}</b><small>{new Date(o.order_date).toLocaleString()} · {o.order_status.replaceAll('_',' ')}</small></div><b>{money(o.total_amount)}</b></div>) : <p className="muted tiny">No orders yet.</p>}</div></section></div>}
  </>;
}
