import React from 'react';
import { Link } from 'react-router-dom';
import { CircleCheck } from 'lucide-react';
import Shell from '../components/Shell';

export default function OrderSuccess() {
  const location = window.history.state?.usr || {}; return <Shell><div className="success-card"><div className="success-icon"><CircleCheck size={36}/></div><span className="eyebrow">ORDER RECEIVED</span><h1>Thank you for your order!</h1><p>Your order has been saved. You can follow its progress from your account.</p>{location.order_number && <div className="order-number">Order number <b>{location.order_number}</b></div>}<Link className="btn primary" to="/my-orders">View my orders</Link><Link className="inline-link" to="/shop">Continue shopping</Link></div></Shell>;
}
