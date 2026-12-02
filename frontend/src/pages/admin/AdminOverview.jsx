import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ShoppingBag, Package, Boxes, Users, ClipboardList, ArrowRight, Store } from 'lucide-react';
import api from '../../api';
import Notice from '../../components/Notice';
import AdminTitle from '../../components/AdminTitle';
import { getError, money, statuses } from '../../utils/helpers';

export default function AdminOverview() {
  const [data, setData] = useState(null); const [error, setError] = useState('');
  useEffect(() => { api.get('/admin/overview').then((r) => setData(r.data)).catch((e) => setError(getError(e))); }, []);
  const stats = data ? [['Active products', data.products, ShoppingBag], ['Customers', data.customers, Users], ['Total orders', data.orders, ClipboardList], ['Pending orders', data.pending_orders, Package], ['Sales total', money(data.sales), Store], ['Low-stock variants', data.low_stock_variants, Boxes]] : [];
  return <><AdminTitle title="Overview" description="A quick look at what is happening in your shoe shop."/><Notice type="error">{error}</Notice><div className="stat-grid">{stats.map(([label, value, Icon]) => <div className="stat-card" key={label}><span><Icon size={19}/></span><small>{label}</small><b>{value}</b></div>)}</div><div className="admin-callout"><div><span className="eyebrow">KEEP YOUR SHOP UP TO DATE</span><h2>Manage products and keep inventory accurate.</h2><p>Update available sizes, colors, stock quantities, and order statuses from the dashboard.</p></div><Link className="btn primary" to="/admin/products">Manage products <ArrowRight size={16}/></Link></div></>;
}
