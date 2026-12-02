import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ShoppingBag, Search } from 'lucide-react';
import api from '../api';
import ProductGrid from '../components/ProductGrid';
import Shell from '../components/Shell';
import Notice from '../components/Notice';
import { getError } from '../utils/helpers';

export default function Shop() {
  const [params, setParams] = useSearchParams();
  const [products, setProducts] = useState([]); const [categories, setCategories] = useState([]); const [loading, setLoading] = useState(true); const [error, setError] = useState('');
  const gender = params.get('gender') || ''; const search = params.get('search') || ''; const categoryId = params.get('category_id') || ''; const [term, setTerm] = useState(search);
  useEffect(() => { api.get('/products/categories').then((r) => setCategories(r.data)).catch((e) => setError(getError(e))); }, []);
  useEffect(() => { setLoading(true); setError(''); api.get('/products', { params: { gender: gender || undefined, category_id: categoryId || undefined, search: search || undefined } }).then((r) => setProducts(r.data)).catch((e) => setError(getError(e))).finally(() => setLoading(false)); }, [gender, categoryId, search]);
  useEffect(() => { setTerm(search); }, [search]);
  const setFilter = (key, value) => { const next = new URLSearchParams(params); value ? next.set(key, value) : next.delete(key); if (key === 'gender') next.delete('category_id'); setParams(next); };
  const submitSearch = (e) => { e.preventDefault(); setFilter('search', term.trim()); };
  const visibleCategories = categories.filter((c) => !gender || c.gender === gender);
  return <Shell><div className="page-heading"><div><span className="eyebrow">B.A.P.S. SHOE SHOP</span><h1>{gender ? `${gender} shoes` : 'All shoes'}</h1><p>{gender ? `Browse ${gender.toLowerCase()} shoes by category.` : 'Browse the available shoes and find a pair you like.'}</p></div></div><div className="shop-toolbar"><form onSubmit={submitSearch} className="search-box"><Search size={17}/><input placeholder="Search shoes..." value={term} onChange={(e) => setTerm(e.target.value)}/><button type="submit">Search</button></form></div><div className="category-filter"><button className={!categoryId ? 'chip active' : 'chip'} onClick={() => setFilter('category_id', '')}>All categories</button>{visibleCategories.map((c) => <button key={c.category_id} className={String(c.category_id) === categoryId ? 'chip active' : 'chip'} onClick={() => setFilter('category_id', String(c.category_id))}>{c.category_name}</button>)}</div>
    {error && <Notice type="error">{error}</Notice>}{loading ? <div className="loading">Loading shoes…</div> : products.length ? <ProductGrid products={products}/> : <div className="empty-state"><ShoppingBag size={28}/><h3>No shoes found</h3><p>Try another category or search.</p></div>}
  </Shell>;
}
