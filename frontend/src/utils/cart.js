import React from 'react';
import api from '../api';
import { useCartStore } from '../store/cartStore';

export async function mergeGuestCart() {
  const store = useCartStore.getState();
  try {
    if (store.items.length) await api.post('/cart/sync', { items: store.items.map((i) => ({ variant_id: i.variant_id, quantity: i.quantity })) });
    const { data } = await api.get('/cart');
    store.setItems(data.map((i) => ({ variant_id: i.variant_id, product_id: i.product_id, product_name: i.product_name, price: Number(i.price), image_url: i.image_url, size: i.size, color: i.color, stock_quantity: Number(i.stock_quantity), quantity: Math.min(Number(i.quantity), Number(i.stock_quantity)) })));
  } catch (_e) { /* The guest cart stays in the browser if merging fails. */ }
}
