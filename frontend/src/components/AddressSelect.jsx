import React, { useEffect, useState } from 'react';
import Notice from './Notice';

const PSGC = 'https://psgc.gitlab.io/api';

const sortByName = (list) => [...list].sort((a, b) => a.name.localeCompare(b.name));

export default function AddressSelect({ value, onChange, prefix = '', required = true }) {
  const k = (n) => `${prefix}${n}`; const get = (n) => value[k(n)] || '';
  const [regions, setRegions] = useState([]); const [provinces, setProvinces] = useState([]); const [cities, setCities] = useState([]); const [barangays, setBarangays] = useState([]);
  const [noProvince, setNoProvince] = useState(false); const [err, setErr] = useState('');
  const fetchList = (path) => fetch(`${PSGC}${path}`).then((r) => { if (!r.ok) throw new Error('load'); return r.json(); }).then(sortByName);
  const fail = () => setErr('Could not load the address list. Check your internet connection and refresh.');
  const regionLabel = (r) => (r.regionName && r.regionName !== r.name ? `${r.regionName} (${r.name})` : r.name);
  const loadCities = async (regionCode, provinceCode, hasProvinces) => (hasProvinces ? (provinceCode ? fetchList(`/provinces/${provinceCode}/cities-municipalities/`) : []) : fetchList(`/regions/${regionCode}/cities-municipalities/`));
  // On first show, load every list needed to display an already-saved address.
  useEffect(() => { let on = true; (async () => { try {
    const r = await fetchList('/regions/'); if (!on) return; setRegions(r);
    const rc = get('region_code'); if (!rc) return;
    const prov = await fetchList(`/regions/${rc}/provinces/`); if (!on) return; setProvinces(prov); setNoProvince(!prov.length);
    const c = await loadCities(rc, get('province_code'), prov.length); if (!on) return; setCities(c);
    const cc = get('city_code'); if (!cc) return;
    const b = await fetchList(`/cities-municipalities/${cc}/barangays/`); if (on) setBarangays(b);
  } catch { if (on) fail(); } })(); return () => { on = false; }; }, []);
  const blank = (from) => { const order = ['region', 'province', 'city', 'barangay']; const out = {}; order.slice(order.indexOf(from)).forEach((n) => { out[k(n)] = ''; out[k(`${n}_code`)] = ''; }); return out; };
  const pickRegion = async (code) => {
    const r = regions.find((x) => x.code === code); setProvinces([]); setCities([]); setBarangays([]); setNoProvince(false);
    onChange({ ...blank('region'), [k('region')]: r ? regionLabel(r) : '', [k('region_code')]: code }); if (!code) return;
    try { const prov = await fetchList(`/regions/${code}/provinces/`); setProvinces(prov);
      if (!prov.length) { setNoProvince(true); onChange({ [k('province')]: 'N/A (no province)', [k('province_code')]: '' }); setCities(await loadCities(code, '', false)); }
    } catch { fail(); }
  };
  const pickProvince = async (code) => {
    const r = provinces.find((x) => x.code === code); setCities([]); setBarangays([]);
    onChange({ ...blank('province'), [k('province')]: r?.name || '', [k('province_code')]: code }); if (!code) return;
    try { setCities(await loadCities(get('region_code'), code, true)); } catch { fail(); }
  };
  const pickCity = async (code) => {
    const r = cities.find((x) => x.code === code); setBarangays([]);
    onChange({ ...blank('city'), [k('city')]: r?.name || '', [k('city_code')]: code }); if (!code) return;
    try { setBarangays(await fetchList(`/cities-municipalities/${code}/barangays/`)); } catch { fail(); }
  };
  const pickBarangay = (code) => { const r = barangays.find((x) => x.code === code); onChange({ [k('barangay')]: r?.name || '', [k('barangay_code')]: code }); };
  return <>
    {err && <div className="span-two"><Notice type="error">{err}</Notice></div>}
    <label>Region<select className="field-input" required={required} value={get('region_code')} onChange={(e) => pickRegion(e.target.value)}><option value="">Select region</option>{regions.map((r) => <option key={r.code} value={r.code}>{regionLabel(r)}</option>)}</select></label>
    <label>Province<select className="field-input" required={required && !noProvince} disabled={noProvince || !provinces.length} value={get('province_code')} onChange={(e) => pickProvince(e.target.value)}><option value="">{noProvince ? 'Not applicable' : 'Select province'}</option>{provinces.map((r) => <option key={r.code} value={r.code}>{r.name}</option>)}</select></label>
    <label>City / Municipality<select className="field-input" required={required} disabled={!cities.length} value={get('city_code')} onChange={(e) => pickCity(e.target.value)}><option value="">Select city / municipality</option>{cities.map((r) => <option key={r.code} value={r.code}>{r.name}</option>)}</select></label>
    <label>Barangay<select className="field-input" required={required} disabled={!barangays.length} value={get('barangay_code')} onChange={(e) => pickBarangay(e.target.value)}><option value="">Select barangay</option>{barangays.map((r) => <option key={r.code} value={r.code}>{r.name}</option>)}</select></label>
  </>;
}
