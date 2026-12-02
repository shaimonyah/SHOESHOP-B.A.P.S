import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export const useCartStore = create(persist((set, get) => ({
  items: [],
  addItem: (product, variant, quantity = 1) => {
    const current = get().items;
    const found = current.find((item) => item.variant_id === variant.variant_id);
    const next = found
      ? current.map((item) => item.variant_id === variant.variant_id ? { ...item, quantity: Math.min(item.stock_quantity, item.quantity + quantity) } : item)
      : [...current, { variant_id: variant.variant_id, product_id: product.product_id, product_name: product.product_name, price: Number(product.price), image_url: product.image_url, size: variant.size, color: variant.color, stock_quantity: Number(variant.stock_quantity), quantity: Math.min(Number(variant.stock_quantity), quantity) }];
    set({ items: next });
  },
  updateQuantity: (variantId, quantity) => set({ items: get().items.map((item) => item.variant_id === variantId ? { ...item, quantity: Math.max(1, Math.min(item.stock_quantity, Number(quantity) || 1)) } : item) }),
  removeItem: (variantId) => set({ items: get().items.filter((item) => item.variant_id !== variantId) }),
  setItems: (items) => set({ items }),
  clearCart: () => set({ items: [] })
}), { name: 'baps-cart' }));
