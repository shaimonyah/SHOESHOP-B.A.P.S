import React, { useEffect } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import api from './api';
import { useAuthStore } from './store/authStore';
import Home from './pages/Home';
import Shop from './pages/Shop';
import ProductDetail from './pages/ProductDetail';
import Cart from './pages/Cart';
import Login from './pages/Login';
import Register from './pages/Register';
import ForgotPassword from './pages/ForgotPassword';
import ResetPassword from './pages/ResetPassword';
import Checkout from './pages/Checkout';
import Profile from './pages/Profile';
import AccountSecurity from './pages/AccountSecurity';
import OrderSuccess from './pages/OrderSuccess';
import MyOrders from './pages/MyOrders';
import AdminArea from './pages/admin/AdminArea';
import Protected from './components/Protected';

function App() {
  const token = useAuthStore((s) => s.token); const setUser = useAuthStore((s) => s.setUser); const logout = useAuthStore((s) => s.logout);
  useEffect(() => { if (!token) return; api.get('/auth/me').then((r) => setUser(r.data.user)).catch(() => logout()); }, [token, setUser, logout]);
  return <div className="min-h-screen bg-cream text-ink"><Routes><Route path="/" element={<Home/>}/><Route path="/shop" element={<Shop/>}/><Route path="/product/:id" element={<ProductDetail/>}/><Route path="/cart" element={<Cart/>}/><Route path="/login" element={<Login/>}/><Route path="/register" element={<Register/>}/><Route path="/forgot-password" element={<ForgotPassword/>}/><Route path="/reset-password" element={<ResetPassword/>}/><Route path="/checkout" element={<Protected><Checkout/></Protected>}/><Route path="/order-success" element={<Protected><OrderSuccess/></Protected>}/><Route path="/my-orders" element={<Protected><MyOrders/></Protected>}/><Route path="/account/profile" element={<Protected><Profile/></Protected>}/><Route path="/account/security" element={<Protected><AccountSecurity/></Protected>}/><Route path="/admin/*" element={<Protected admin><AdminArea/></Protected>}/><Route path="*" element={<Navigate to="/" replace/>}/></Routes></div>;
}

export default App;
