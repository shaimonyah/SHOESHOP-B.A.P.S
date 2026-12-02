import React from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { ShoppingBag, LogOut, ShieldCheck, LayoutDashboard, Boxes, Users, ClipboardList, Store } from 'lucide-react';
import { useAuthStore } from '../store/authStore';

export default function AdminLayout({ children }) {
  const { user, logout } = useAuthStore(); const navigate = useNavigate();
  const links = [
    ['/admin', 'Overview', LayoutDashboard], ['/admin/products', 'Products', ShoppingBag], ['/admin/inventory', 'Inventory', Boxes], ['/admin/orders', 'Orders & Payments', ClipboardList], ['/admin/customers', 'Customers', Users],
    ...(user?.role === 'super_admin' ? [['/admin/admins', 'Admin Accounts', ShieldCheck]] : []), ['/admin/settings', 'Store Settings', Store]
  ];
  return <div className="admin-frame"><header className="admin-topbar"><Link to="/admin" className="brand"><span className="brand-mark">B.</span><span><b>B.A.P.S.</b><small>SHOE SHOP · ADMIN</small></span></Link><button className="text-button" onClick={() => { logout(); navigate('/login'); }}><LogOut size={17}/> <span>Sign out</span></button></header><div className="admin-layout"><aside className="admin-sidebar"><nav>{links.map(([to, label, Icon]) => <NavLink end={to === '/admin'} to={to} key={to}><Icon size={17}/>{label}</NavLink>)}</nav></aside><section className="admin-content">{children}</section></div></div>;
}
