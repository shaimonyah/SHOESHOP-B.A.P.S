import React from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuthStore } from '../../store/authStore';
import AdminOverview from './AdminOverview';
import Shell from '../../components/Shell';
import AdminProducts from './AdminProducts';
import AdminInventory from './AdminInventory';
import AdminSettings from './AdminSettings';
import AdminAdmins from './AdminAdmins';
import AdminLayout from '../../components/AdminLayout';
import AdminOrders from './AdminOrders';
import AdminCustomers from './AdminCustomers';

export default function AdminArea() {
  return <Shell admin><AdminLayout><Routes><Route index element={<AdminOverview/>}/><Route path="products" element={<AdminProducts/>}/><Route path="inventory" element={<AdminInventory/>}/><Route path="orders" element={<AdminOrders/>}/><Route path="customers" element={<AdminCustomers/>}/><Route path="admins" element={useAuthStore.getState().user?.role === 'super_admin' ? <AdminAdmins/> : <Navigate to="/admin" replace/>}/><Route path="settings" element={<AdminSettings/>}/><Route path="*" element={<Navigate to="/admin" replace/>}/></Routes></AdminLayout></Shell>;
}
