import { createContext, useContext, useEffect, useState } from 'react';
import { thumbSrc } from '../media.js';

const CartContext = createContext(null);

function loadCart() {
  try {
    return JSON.parse(localStorage.getItem('cart')) || [];
  } catch {
    return [];
  }
}

export function CartProvider({ children }) {
  const [items, setItems] = useState(loadCart);

  useEffect(() => {
    localStorage.setItem('cart', JSON.stringify(items));
  }, [items]);

  // Same product with a different color/size is a separate line
  const keyOf = (i) => `${i.productId}-${i.color || ''}-${i.size || ''}`;

  function addItem(product, { color, size, quantity = 1 } = {}) {
    const line = {
      productId: product._id,
      name: product.name,
      price: product.price,
      image: thumbSrc(product),
      stock: product.stock,
      color,
      size,
      quantity,
    };
    setItems((prev) => {
      const existing = prev.find((i) => keyOf(i) === keyOf(line));
      if (existing) {
        return prev.map((i) =>
          keyOf(i) === keyOf(line) ? { ...i, quantity: Math.min(i.quantity + quantity, i.stock) } : i
        );
      }
      return [...prev, line];
    });
  }

  function updateQty(key, quantity) {
    setItems((prev) =>
      prev.map((i) => (keyOf(i) === key ? { ...i, quantity: Math.max(1, Math.min(quantity, i.stock)) } : i))
    );
  }

  const removeItem = (key) => setItems((prev) => prev.filter((i) => keyOf(i) !== key));
  const clear = () => setItems([]);
  const count = items.reduce((s, i) => s + i.quantity, 0);
  const subtotal = items.reduce((s, i) => s + i.price * i.quantity, 0);

  return (
    <CartContext.Provider value={{ items, addItem, updateQty, removeItem, clear, count, subtotal, keyOf }}>
      {children}
    </CartContext.Provider>
  );
}

export const useCart = () => useContext(CartContext);
