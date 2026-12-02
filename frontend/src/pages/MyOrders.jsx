import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Package } from 'lucide-react';
import api from '../api';
import Shell from '../components/Shell';
import Notice from '../components/Notice';
import { getError, money } from '../utils/helpers';

const deliverySteps = [['pending', 'Order placed'], ['confirmed', 'Confirmed'], ['processing', 'Preparing'], ['shipped', 'Shipped'], ['delivered', 'Delivered']];
const pickupSteps = [['pending', 'Order placed'], ['confirmed', 'Confirmed'], ['processing', 'Preparing'], ['ready_for_pickup', 'Ready for pickup'], ['delivered', 'Picked up']];
function OrderTimeline({ order }) {
  if (order.order_status === 'cancelled') return <div className="timeline-cancelled">This order was cancelled.</div>;
  const steps = order.delivery_method === 'store_pickup' ? pickupSteps : deliverySteps;
  const current = steps.findIndex(([status]) => status === order.order_status);
  return <><div className="order-timeline">{steps.map(([status, label], index) => <div className={`timeline-step ${index < current ? 'complete' : ''} ${index === current ? 'current' : ''}`} key={status}><span className="timeline-dot">{index < current ? '✓' : index + 1}</span><small>{label}</small></div>)}</div>
    {order.history?.length > 0 && <div className="customer-order-history">{order.history.map((event, index) => <div className="customer-history-event" key={`${event.new_status}-${event.changed_at}-${index}`}><span/><div><b>{order.delivery_method === 'store_pickup' && event.new_status === 'delivered' ? 'Picked up' : event.new_status.replaceAll('_', ' ')}</b><small>{new Date(event.changed_at).toLocaleString()}</small></div></div>)}</div>}
  </>;
}
function fullAddress(order) { return [order.street_address, order.barangay, order.city, order.province, order.region, order.postal_code].filter(Boolean).join(', '); }

export default function MyOrders() {
  const [orders, setOrders] = useState([]); const [error, setError] = useState('');
  const load = () => api.get('/orders/my').then((r) => setOrders(r.data)).catch((e) => setError(getError(e)));
  useEffect(() => { load(); }, []);
  const cancel = async (id) => { if (!window.confirm('Cancel this pending order?')) return; try { await api.post(`/orders/${id}/cancel`); load(); } catch (e) { setError(getError(e)); } };
  return <Shell><div className="page-heading"><span className="eyebrow">YOUR ACCOUNT</span><h1>My orders</h1><p>Check your order details and latest status.</p></div><Notice type="error">{error}</Notice>{!orders.length ? <div className="empty-state"><Package size={30}/><h3>No orders yet</h3><Link to="/shop" className="btn primary">Browse shoes</Link></div> : <div className="order-list">{orders.map((o) => <article className="order-card" key={o.order_id}><div className="order-card-head"><div><small>ORDER NUMBER</small><b>{o.order_number}</b><span className="muted tiny">{new Date(o.order_date).toLocaleString()}</span></div><span className={`status-pill ${o.order_status}`}>{o.delivery_method === 'store_pickup' && o.order_status === 'delivered' ? 'Picked up' : o.order_status.replaceAll('_',' ')}</span></div><OrderTimeline order={o}/><div className="order-items">{o.items?.map((i, idx) => <div key={idx}><span>{i.product_name} · {i.size} / {i.color} × {i.quantity}</span><b>{money(i.subtotal)}</b></div>)}</div><div className="customer-order-address"><small>{o.delivery_method === 'store_pickup' ? 'PICKUP' : 'DELIVERY ADDRESS'}</small><span>{o.delivery_method === 'store_pickup' ? 'Store pickup' : fullAddress(o) || 'Address not available'}</span></div><div className="order-card-foot"><span>{o.delivery_method === 'store_pickup' ? 'Store pickup' : 'Delivery'} · {o.payment_method === 'cod' ? 'COD' : (o.online_payment_type || 'Online payment')}</span><b>{money(o.total_amount)}</b></div>{o.order_status === 'pending' && <button className="remove-link" onClick={() => cancel(o.order_id)}>Cancel order</button>}</article>)}</div>}</Shell>;
}
