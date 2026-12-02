import React, { useEffect, useMemo, useState } from 'react';
import { Archive, CalendarDays, ChevronLeft, ChevronRight, Eye, RotateCcw, Search, Trash2, X } from 'lucide-react';
import api from '../../api';
import AdminTitle from '../../components/AdminTitle';
import Notice from '../../components/Notice';
import { getError, money, statuses } from '../../utils/helpers';

const PAGE_SIZE = 10;
const labelStatus = (status, deliveryMethod) => deliveryMethod === 'store_pickup' && status === 'delivered' ? 'Picked up' : String(status || '').replaceAll('_', ' ');
const joinAddress = (o) => [o.street_address, o.barangay, o.city, o.province, o.region, o.postal_code].filter(Boolean).join(', ');

function HistoryTimeline({ history = [], order }) {
  const steps = order.delivery_method === 'store_pickup'
    ? [['pending', 'Order placed'], ['confirmed', 'Confirmed'], ['processing', 'Preparing'], ['ready_for_pickup', 'Ready for pickup'], ['delivered', 'Picked up']]
    : [['pending', 'Order placed'], ['confirmed', 'Confirmed'], ['processing', 'Preparing'], ['shipped', 'Shipped'], ['delivered', 'Delivered']];
  const current = steps.findIndex(([status]) => status === order.order_status);
  if (order.order_status === 'cancelled') return <div className="timeline-cancelled">This order was cancelled.</div>;
  return <div className="waybill-timeline">
    <div className="order-timeline">{steps.map(([status, text], index) => <div className={`timeline-step ${index < current ? 'complete' : ''} ${index === current ? 'current' : ''}`} key={status}><span className="timeline-dot">{index < current ? '✓' : index + 1}</span><small>{text}</small></div>)}</div>
    {history.length > 0 && <div className="history-events">{history.map((event) => <div className="history-event" key={event.history_id || `${event.new_status}-${event.changed_at}`}><span className="history-event-dot"/><div><b>{labelStatus(event.new_status, order.delivery_method)}</b><small>{event.remarks || 'Status updated'} · {new Date(event.changed_at).toLocaleString()}</small></div></div>)}</div>}
  </div>;
}

export default function AdminOrders() {
  const [orders, setOrders] = useState([]);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [search, setSearch] = useState('');
  const [date, setDate] = useState('');
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState(null);
  const [selectedCustomer, setSelectedCustomer] = useState(null);
  const [showRecycle, setShowRecycle] = useState(false);
  const [recycleRows, setRecycleRows] = useState([]);
  const [busy, setBusy] = useState(false);

  const load = async () => {
    try { const { data } = await api.get('/admin/orders'); setOrders(data); }
    catch (e) { setError(getError(e)); }
  };
  const loadRecycle = async () => {
    try { const { data } = await api.get('/admin/recycle-bin?type=order'); setRecycleRows(data); }
    catch (e) { setError(getError(e)); }
  };
  useEffect(() => { load(); }, []);
  useEffect(() => { if (showRecycle) loadRecycle(); }, [showRecycle]);

  const filtered = useMemo(() => orders.filter((o) => {
    const haystack = [o.order_number, o.customer_name, o.recipient_name, o.email, o.recipient_phone, o.city, o.province, ...(o.items || []).map((i) => i.product_name)].join(' ').toLowerCase();
    const matchesSearch = !search.trim() || haystack.includes(search.trim().toLowerCase());
    const matchesDate = !date || new Date(o.order_date).toLocaleDateString('en-CA') === date;
    return matchesSearch && matchesDate;
  }), [orders, search, date]);
  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const visible = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const openDetails = async (id) => {
    setError('');
    try { const { data } = await api.get(`/admin/orders/${id}`); setSelected(data); }
    catch (e) { setError(getError(e)); }
  };
  const updateStatus = async (order, status) => {
    if (status === order.order_status) return;
    const normalFlow = {
      pending: ['confirmed', 'cancelled'], confirmed: ['processing', 'cancelled'],
      processing: order.delivery_method === 'store_pickup' ? ['ready_for_pickup', 'cancelled'] : ['shipped', 'cancelled'],
      shipped: ['delivered', 'cancelled'], ready_for_pickup: ['delivered', 'cancelled'], delivered: [], cancelled: []
    };
    const correction = !normalFlow[order.order_status]?.includes(status);
    const nextLabel = labelStatus(status, order.delivery_method);
    const confirmText = correction
      ? `Correct order ${order.order_number} from ${labelStatus(order.order_status, order.delivery_method)} to ${nextLabel}?`
      : `Are you sure you want to mark order ${order.order_number} as ${nextLabel}?`;
    if (!window.confirm(confirmText)) return;
    setBusy(true); setError(''); setMessage('');
    try {
      await api.patch(`/admin/orders/${order.order_id}/status`, { order_status: status, allow_correction: correction });
      setMessage('Order status updated.');
      await load();
      if (selected?.order?.order_id === order.order_id) await openDetails(order.order_id);
    } catch (e) { setError(getError(e)); }
    finally { setBusy(false); }
  };
  const updatePayment = async (orderId, status) => {
    setError(''); setMessage('');
    try { await api.patch(`/admin/orders/${orderId}/payment`, { payment_status: status }); setMessage('Payment status updated.'); await load(); if (selected?.order?.order_id === orderId) await openDetails(orderId); }
    catch (e) { setError(getError(e)); }
  };
  const archive = async (order) => {
    if (!window.confirm(`Move order ${order.order_number} to the recycle bin? You can restore it later.`)) return;
    try { await api.delete(`/admin/orders/${order.order_id}`); setMessage('Order moved to the recycle bin.'); await load(); if (selected?.order?.order_id === order.order_id) setSelected(null); if (showRecycle) loadRecycle(); }
    catch (e) { setError(getError(e)); }
  };
  const restore = async (item) => {
    try { await api.post(`/admin/recycle-bin/${item.archive_id}/restore`); setMessage('Order restored.'); await Promise.all([load(), loadRecycle()]); }
    catch (e) { setError(getError(e)); }
  };

  const order = selected?.order;
  return <>
    <AdminTitle title="Orders & Payments" description="Search orders, check payment details, and update fulfillment." />
    <Notice type="error">{error}</Notice><Notice type="success">{message}</Notice>
    <div className="admin-toolbar record-toolbar">
      <div className="search-box"><Search size={15}/><input placeholder="Search order, customer, phone, or item…" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }}/></div>
      <label className="date-filter"><CalendarDays size={14}/><input aria-label="Filter by order date" type="date" value={date} onChange={(e) => { setDate(e.target.value); setPage(1); }}/></label>
      <button className={`btn ${showRecycle ? 'primary' : 'outline'}`} onClick={() => setShowRecycle((v) => !v)}><Archive size={15}/>{showRecycle ? 'Back to orders' : 'Recycle bin'}</button>
    </div>

    {showRecycle ? <div className="admin-panel"><div className="panel-heading"><h2>Order recycle bin</h2><span className="muted tiny">Archived orders can be restored.</span></div>
      <div className="table-wrap"><table><thead><tr><th>Order</th><th>Customer</th><th>Total</th><th>Removed on</th><th>Action</th></tr></thead><tbody>{recycleRows.map((r) => <tr key={r.archive_id}><td><b>{r.record_title || `Order #${r.entity_id}`}</b></td><td>{r.record_subtitle || '—'}</td><td>{r.total_amount == null ? '—' : money(r.total_amount)}</td><td>{new Date(r.archived_at).toLocaleString()}</td><td><button className="btn small outline" onClick={() => restore(r)}><RotateCcw size={14}/> Restore</button></td></tr>)}</tbody></table>{!recycleRows.length && <p className="empty-table">The recycle bin is empty.</p>}</div>
    </div> : <>
      <div className="admin-panel"><div className="panel-heading"><h2>Order list</h2><span className="muted tiny">{filtered.length} order(s)</span></div>
        <div className="table-wrap"><table><thead><tr><th>Order / Customer</th><th>Items / Total</th><th>Fulfillment</th><th>Payment</th><th>Order status</th><th>Details</th></tr></thead><tbody>
          {visible.map((o) => <tr key={o.order_id}>
            <td><b>{o.order_number}</b><small>{o.recipient_name} · {o.email}</small><small>{new Date(o.order_date).toLocaleString()}</small></td>
            <td><small>{o.items?.length || 0} item type(s)</small><b>{money(o.total_amount)}</b></td>
            <td><small>{o.delivery_method === 'store_pickup' ? 'Store pickup' : 'Delivery'}</small><small>{o.delivery_method === 'own_delivery' ? [o.city, o.province].filter(Boolean).join(', ') || 'Address on file' : 'Pick up at store'}</small></td>
            <td><small>{o.payment_method === 'cod' ? 'COD' : `${o.online_payment_type || 'Online'} · ${o.reference_number || 'No reference'}`}</small><select className="table-select" value={o.payment_status || 'pending'} onChange={(e) => updatePayment(o.order_id, e.target.value)}><option value="pending">Payment pending</option><option value="paid">Paid</option><option value="failed">Failed</option><option value="refunded">Refunded</option></select></td>
            <td><select className="table-select" value={o.order_status} onChange={(e) => updateStatus(o, e.target.value)} disabled={busy}>{statuses.filter((s) => o.delivery_method === 'store_pickup' ? s !== 'shipped' : s !== 'ready_for_pickup').map((s) => <option value={s} key={s}>{labelStatus(s, o.delivery_method)}</option>)}</select></td>
            <td><div className="table-actions"><button className="small-icon" title="View order details" onClick={() => openDetails(o.order_id)}><Eye size={15}/></button><button className="small-icon danger" title="Move to recycle bin" onClick={() => archive(o)}><Trash2 size={15}/></button></div></td>
          </tr>)}
        </tbody></table>{!visible.length && <p className="empty-table">No matching orders found.</p>}</div>
        <div className="table-pagination"><small>Showing {filtered.length ? (page - 1) * PAGE_SIZE + 1 : 0}–{Math.min(page * PAGE_SIZE, filtered.length)} of {filtered.length}</small><div><button disabled={page <= 1} onClick={() => setPage((v) => v - 1)}><ChevronLeft size={15}/></button><span>Page {page} of {pageCount}</span><button disabled={page >= pageCount} onClick={() => setPage((v) => v + 1)}><ChevronRight size={15}/></button></div></div>
      </div>
    </>}

    {selected && order && <div className="record-modal-backdrop" role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget) setSelected(null); }}><section className="record-modal" role="dialog" aria-modal="true" aria-labelledby="order-details-title">
      <div className="record-modal-head"><div><span className="eyebrow">ORDER DETAILS / WAYBILL</span><h2 id="order-details-title">{order.order_number}</h2><small>{new Date(order.order_date).toLocaleString()}</small></div><button className="small-icon" onClick={() => setSelected(null)} aria-label="Close details"><X size={17}/></button></div>
      <div className="waybill-section"><div className="waybill-section-heading"><h3>Customer and delivery details</h3><span className={`status-pill ${order.order_status}`}>{labelStatus(order.order_status, order.delivery_method)}</span></div><div className="waybill-grid">
        <div><small>Customer</small><b>{order.customer_name}</b><span>{order.customer_email}</span><button className="text-button waybill-profile-link" onClick={async () => { try { const { data } = await api.get(`/admin/customers/${order.customer_id}`); setSelectedCustomer(data); } catch (e) { setError(getError(e)); } }}>View customer profile</button></div>
        <div><small>Contact number</small><b>{order.recipient_phone || order.account_phone || '—'}</b></div>
        <div><small>Recipient</small><b>{order.recipient_name}</b></div>
        <div><small>Delivery method</small><b>{order.delivery_method === 'store_pickup' ? 'Store pickup' : 'Delivery'}</b></div>
        <div className="waybill-grid-wide"><small>{order.delivery_method === 'store_pickup' ? 'Pickup' : 'Delivery address'}</small><b>{order.delivery_method === 'store_pickup' ? 'Customer will pick up the order at the store.' : joinAddress(order) || 'No delivery address saved.'}</b></div>
      </div></div>
      <div className="waybill-section"><h3>Items ordered</h3><div className="waybill-items">{selected.items.map((item, index) => <div className="waybill-item" key={index}><div><b>{item.product_name}</b><small>Size {item.size || '—'} · {item.color || '—'} · Qty {item.quantity}</small></div><div><small>{money(item.unit_price)} each</small><b>{money(item.subtotal)}</b></div></div>)}</div><div className="waybill-total"><span>Order total</span><b>{money(order.total_amount)}</b></div></div>
      <div className="waybill-section"><h3>Payment details</h3><div className="waybill-grid"><div><small>Payment method</small><b>{order.payment_method === 'cod' ? 'Cash on Delivery' : `${order.online_payment_type || 'Online payment'}`}</b></div><div><small>Payment status</small><b>{order.payment_status || 'Pending'}</b></div>{order.reference_number && <div className="waybill-grid-wide"><small>Reference number</small><b>{order.reference_number}</b></div>}</div><label className="waybill-payment-select">Update payment status<select className="field-input" value={order.payment_status || 'pending'} onChange={(e) => updatePayment(order.order_id, e.target.value)}><option value="pending">Pending</option><option value="paid">Paid</option><option value="failed">Failed</option><option value="refunded">Refunded</option></select></label></div>
      <div className="waybill-section"><div className="waybill-section-heading"><h3>Order progress</h3><select className="table-select" value={order.order_status} disabled={busy} onChange={(e) => updateStatus(order, e.target.value)}>{statuses.filter((s) => order.delivery_method === 'store_pickup' ? s !== 'shipped' : s !== 'ready_for_pickup').map((s) => <option value={s} key={s}>{labelStatus(s, order.delivery_method)}</option>)}</select></div><HistoryTimeline history={selected.history} order={order}/></div>
    </section></div>}
    {selectedCustomer && <div className="record-modal-backdrop" role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget) setSelectedCustomer(null); }}><section className="record-modal customer-profile-modal" role="dialog" aria-modal="true" aria-labelledby="linked-customer-profile-title"><div className="record-modal-head"><div><span className="eyebrow">CUSTOMER PROFILE</span><h2 id="linked-customer-profile-title">{selectedCustomer.customer.full_name}</h2><small>{selectedCustomer.customer.email}</small></div><button className="small-icon" onClick={() => setSelectedCustomer(null)} aria-label="Close customer profile"><X size={17}/></button></div><div className="waybill-section"><h3>Contact information</h3><div className="waybill-grid"><div><small>Phone</small><b>{selectedCustomer.customer.phone || '—'}</b></div><div><small>Account status</small><b>{selectedCustomer.customer.account_status}</b></div><div className="waybill-grid-wide"><small>Saved address</small><b>{[selectedCustomer.customer.address_street_address, selectedCustomer.customer.address_barangay, selectedCustomer.customer.address_city, selectedCustomer.customer.address_province, selectedCustomer.customer.address_region, selectedCustomer.customer.address_postal_code].filter(Boolean).join(', ') || 'No saved address.'}</b></div></div></div><div className="waybill-section"><h3>Recent orders</h3>{selectedCustomer.orders.length ? selectedCustomer.orders.map((item) => <div className="customer-order-row" key={item.order_id}><div><b>{item.order_number}</b><small>{new Date(item.order_date).toLocaleString()} · {item.order_status.replaceAll('_', ' ')}</small></div><b>{money(item.total_amount)}</b></div>) : <p className="muted tiny">No orders yet.</p>}</div></section></div>}
  </>;
}
