import React from 'react';
import { ShoppingBag } from 'lucide-react';
import { imageUrl } from '../api';

export default function ProductImage({ src, name }) {
  return src ? <img className="product-image" src={imageUrl(src)} alt={name} /> : <div className="product-placeholder"><ShoppingBag size={34}/><span>Product image</span></div>;
}
