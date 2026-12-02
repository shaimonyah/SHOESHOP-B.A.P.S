import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ShoppingBag, ArrowRight } from 'lucide-react';
import { useAuthStore } from '../store/authStore';
import { useCartStore } from '../store/cartStore';
import ProductImage from '../components/ProductImage';
import Shell from '../components/Shell';
import { money } from '../utils/helpers';

export default function Cart() {
  const { items, updateQuantity, removeItem } = useCartStore(); const total = items.reduce((n, item) => n + item.price * item.quantity, 0); const user = useAuthStore((s) => s.user); const navigate = useNavigate();
  return <Shell><div className="page-heading"><span className="eyebrow">YOUR PICKS</span><h1>Shopping bag</h1><p>Review your pair before you make it yours.</p></div>{!items.length ? <div className="empty-state"><ShoppingBag size={30}/><h3>Your bag is waiting for a little love.</h3><Link to="/shop" className="btn primary">Continue shopping</Link></div> : <div className="cart-layout"><div className="cart-list">{items.map((item) => <div className="cart-row" key={item.variant_id}><div className="cart-thumb"><ProductImage src={item.image_url} name={item.product_name}/></div><div className="cart-item-info"><b>{item.product_name}</b><small>Size {item.size} · {item.color}</small><small>{money(item.price)}</small><button className="remove-link" onClick={() => removeItem(item.variant_id)}>Remove</button></div><div className="cart-controls"><div className="quantity-control compact"><button onClick={() => updateQuantity(item.variant_id, item.quantity - 1)}>−</button><span>{item.quantity}</span><button disabled={item.quantity >= item.stock_quantity} onClick={() => updateQuantity(item.variant_id, item.quantity + 1)}>+</button></div><b>{money(item.price * item.quantity)}</b></div></div>)}</div><aside className="summary-card"><h2>Order summary</h2><div><span>Subtotal</span><b>{money(total)}</b></div><div><span>Delivery</span><b className="free">FREE</b></div><hr/><div className="summary-total"><span>Total</span><b>{money(total)}</b></div><button className="btn primary full" onClick={() => navigate(user ? '/checkout' : '/login?next=%2Fcheckout')}>Proceed to checkout <ArrowRight size={17}/></button><p className="muted tiny">Sign in is required at checkout. Your guest cart will be kept.</p></aside></div>}</Shell>;
}
