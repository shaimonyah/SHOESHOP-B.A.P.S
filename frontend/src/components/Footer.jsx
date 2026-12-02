import React, { useEffect, useState } from 'react';
import { Mail, MapPin, Phone } from 'lucide-react';
import api, { imageUrl } from '../api';

export default function Footer() {
  const [settings, setSettings] = useState(null);
  useEffect(() => {
    let active = true;
    api.get('/products/store-settings').then(({ data }) => { if (active) setSettings(data); }).catch(() => { if (active) setSettings(null); });
    return () => { active = false; };
  }, []);
  return <footer className="store-footer">
    <div className="store-footer-inner">
      <div className="store-footer-brand">
        {settings?.logo_url ? <img src={imageUrl(settings.logo_url)} alt="Store logo"/> : <span className="brand-mark">B.</span>}
        <span><b>{settings?.store_name || 'B.A.P.S.'}</b><small>SHOE SHOP</small></span>
      </div>
      <p className="store-footer-tagline">Shoes for everyday wear.</p>
      <div className="store-footer-contact">
        {settings?.contact_number && <a href={`tel:${settings.contact_number}`}><Phone size={14}/><span>{settings.contact_number}</span></a>}
        {settings?.contact_email && <a href={`mailto:${settings.contact_email}`}><Mail size={14}/><span>{settings.contact_email}</span></a>}
        {settings?.store_address && <span><MapPin size={14}/><span>{settings.store_address}</span></span>}
      </div>
      <small className="store-footer-copy">© {new Date().getFullYear()} {settings?.store_name || 'B.A.P.S. Shoe Shop'}</small>
    </div>
  </footer>;
}
