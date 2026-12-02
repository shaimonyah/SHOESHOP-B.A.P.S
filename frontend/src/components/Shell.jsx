import React from 'react';
import Footer from './Footer';
import Header from './Header';

export default function Shell({ children, admin = false }) { if (admin) return <div className="admin-shell admin-only">{children}</div>; return <><Header/><main className="mx-auto min-h-[70vh] max-w-[1200px] px-4 pb-14 sm:px-7 sm:pb-20">{children}</main><Footer/></>; }
