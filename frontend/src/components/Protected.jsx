import React from 'react';
import { Navigate } from 'react-router-dom';
import { useAuthStore } from '../store/authStore';

export default function Protected({ children, admin = false }) {
  const user = useAuthStore((s) => s.user);
  if (!user) return <Navigate to={`/login?next=${encodeURIComponent(window.location.pathname)}`} replace/>;
  if (admin && !['admin','super_admin'].includes(user.role)) return <Navigate to="/" replace/>;
  return children;
}
