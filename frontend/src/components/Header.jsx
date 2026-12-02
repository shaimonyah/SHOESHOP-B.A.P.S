import React, { useEffect, useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { ShoppingBag, UserRound, LogOut, Menu, X } from 'lucide-react';
import { useAuthStore } from '../store/authStore';
import { useCartStore } from '../store/cartStore';
import api, { imageUrl } from '../api';

export default function Header() {
  const { user, logout } = useAuthStore();
  const count = useCartStore((s) => s.items.reduce((n, item) => n + item.quantity, 0));
  const [open, setOpen] = useState(false); const [store, setStore] = useState({ store_name: 'B.A.P.S. Shoe Shop', logo_url: null });
  useEffect(() => { api.get('/products/store-settings').then((r) => setStore(r.data)).catch(() => {}); }, []);
  const navigate = useNavigate();
  const signOut = () => { logout(); navigate('/'); setOpen(false); };
  const links = <>
    <NavLink to="/shop?gender=Men">Men</NavLink><NavLink to="/shop?gender=Women">Women</NavLink><NavLink to="/shop?gender=Unisex">Unisex</NavLink>
    {user && <NavLink to="/my-orders">My Orders</NavLink>}
    {user && <NavLink to="/account/profile">Profile</NavLink>}
    {user && ['admin','super_admin'].includes(user.role) && <NavLink to="/admin">Admin</NavLink>}
  </>;
  return <header className="site-header"><div className="header-inner">
    <Link to="/" className="brand">{store.logo_url ? <img className="header-store-logo" src={imageUrl(store.logo_url)} alt={store.store_name}/> : <span className="brand-mark">B.</span>}<span><b>{store.store_name || 'B.A.P.S.'}</b><small>SHOE SHOP</small></span></Link>
    <nav className={`main-nav ${open ? 'open' : ''}`}>{links}</nav>
    <div className="header-actions"><Link className="icon-link" to="/cart" aria-label="Shopping cart"><ShoppingBag size={19}/><span className="cart-count">{count}</span></Link>
      {user ? <button className="text-button" onClick={signOut}><LogOut size={17}/> <span>Sign out</span></button> : <Link className="text-button" to="/login"><UserRound size={17}/> <span>Sign in</span></Link>}
      <button className="mobile-menu" onClick={() => setOpen(!open)} aria-label="Toggle menu">{open ? <X/> : <Menu/>}</button>
    </div>
  </div></header>;
}
