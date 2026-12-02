import React from 'react';
import { Link } from 'react-router-dom';
import ProductImage from './ProductImage';
import { money } from '../utils/helpers';

export default function ProductGrid({ products }) {
  return <div className="grid grid-cols-2 gap-x-[11px] gap-y-[17px] sm:grid-cols-4 sm:gap-x-4 sm:gap-y-[22px]">{products.map((p) => <Link to={`/product/${p.product_id}`} className="product-card" key={p.product_id}><div className="product-card-image"><ProductImage src={p.image_url} name={p.product_name}/><span className="product-gender">{p.gender}</span></div><div className="product-card-info"><div><h3>{p.product_name}</h3><small>{p.category_name}</small></div><b>{money(p.price)}</b></div><small className="stock-note">{Number(p.total_stock) > 0 ? 'Available now' : 'Out of stock'}</small></Link>)}</div>;
}
