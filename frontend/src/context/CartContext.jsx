import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { useAuth } from './AuthContext';

const CartContext = createContext(null);

const productImage = (product) => {
  const images = Array.isArray(product.images) ? product.images : [];
  const primary = images.find((image) => image?.is_primary)?.image_url;
  return product.primary_image || product.image_url || primary || images[0]?.image_url || '';
};

const quantityStepFor = (product) => {
  const unit = String(product.unit || '').toLowerCase();
  const minimum = Number(product.min_order_quantity || 0);
  if (['kg', 'kilogram', 'kilograms', 'litre', 'liter', 'l'].includes(unit)) return 0.5;
  if (['gram', 'g'].includes(unit)) return minimum > 0 ? minimum : 50;
  return 1;
};
const tidyQuantity = (value) => Number(Number(value).toFixed(3));

export const CartProvider = ({ children }) => {
  const { user, loading: authLoading } = useAuth();
  const storageKey = user?.role === 'CONSUMER' && user.id ? 'f2h_cart_user_' + user.id : null;
  const [items, setItems] = useState([]);
  const [isReady, setIsReady] = useState(false);
  const [loadedStorageKey, setLoadedStorageKey] = useState(undefined);
  const canUseCart = !authLoading && !!storageKey && loadedStorageKey === storageKey;

  useEffect(() => {
    if (authLoading) return;
    setIsReady(false);
    try {
      // Remove the old shared guest cart so a stale anonymous basket cannot appear to another role.
      localStorage.removeItem('f2h_cart');
      if (!storageKey) {
        setItems([]);
        setLoadedStorageKey(null);
        setIsReady(true);
        return;
      }
      const saved = localStorage.getItem(storageKey);
      if (saved) {
        const parsed = JSON.parse(saved);
        const restored = (parsed.items || []).map((item) => ({
          ...item,
          seller_id: item.seller_id ?? parsed.sellerId ?? null,
          seller_farm_name: item.seller_farm_name || parsed.sellerFarmName || 'Farm',
          image: item.image || item.primary_image || '',
          quantity_step: Number(item.quantity_step) || quantityStepFor(item),
          min_quantity: Number(item.min_quantity) || Number(item.min_order_quantity) || quantityStepFor(item),
          is_available: item.is_available ?? Number(item.max_stock) > 0,
        }));
        setItems(restored);
        localStorage.setItem(storageKey, JSON.stringify({ items: restored }));
      } else {
        setItems([]);
      }
    } catch {
      if (storageKey) localStorage.removeItem(storageKey);
      setItems([]);
    } finally {
      setLoadedStorageKey(storageKey);
      setIsReady(true);
    }
  }, [authLoading, storageKey]);

  const persistCart = (nextItems) => {
    if (!storageKey) return;
    const singleSeller = nextItems.length > 0 &&
      nextItems.every((item) => String(item.seller_id) === String(nextItems[0].seller_id));
    localStorage.setItem(storageKey, JSON.stringify({
      items: nextItems,
      sellerId: singleSeller ? nextItems[0].seller_id : null,
      sellerFarmName: singleSeller ? nextItems[0].seller_farm_name : '',
    }));
  };

  const saveCart = (nextItems) => {
    setItems(nextItems);
    persistCart(nextItems);
  };

  const mergeProduct = (currentItems, product, quantity) => {
    const prodSellerId = product.seller_id ?? product.seller?.id;
    if (prodSellerId == null || Number(product.stock_quantity) <= 0) return currentItems;
    const farmName = product.seller_farm_name || product.seller?.farm_name || 'Farm';
    const image = productImage(product);
    const step = quantityStepFor(product);
    const minimum = Number(product.min_order_quantity) > 0 ? Number(product.min_order_quantity) : step;
    const existingIndex = currentItems.findIndex((item) => String(item.product_id) === String(product.id));
    const nextItems = [...currentItems];

    if (existingIndex >= 0) {
      const current = nextItems[existingIndex];
      nextItems[existingIndex] = {
        ...current,
        image: image || current.image,
        quantity: tidyQuantity(Math.min(Number(current.quantity) + Number(quantity), Number(product.stock_quantity))),
        max_stock: Number(product.stock_quantity),
        is_available: true,
        quantity_step: step,
        min_quantity: minimum,
      };
    } else {
      nextItems.push({
        product_id: product.id,
        name: product.name,
        unit: product.unit,
        price_per_unit: Number(product.price_per_unit),
        quantity: tidyQuantity(Math.min(Math.max(Number(quantity), minimum), Number(product.stock_quantity))),
        max_stock: Number(product.stock_quantity),
        is_available: true,
        quantity_step: step,
        min_quantity: minimum,
        image,
        category_name: product.category_name || product.category?.name || '',
        seller_id: prodSellerId,
        seller_farm_name: farmName,
      });
    }
    return nextItems;
  };

  const addToCart = (product, quantity = 1) => {
    if (!canUseCart || !isReady) return false;
    const prodSellerId = product.seller_id ?? product.seller?.id;
    if (prodSellerId == null || Number(product.stock_quantity) <= 0) return false;
    setItems((currentItems) => {
      const nextItems = mergeProduct(currentItems, product, quantity);
      persistCart(nextItems);
      return nextItems;
    });
    return true;
  };

  const addItemsToCart = (entries) => {
    if (!canUseCart || !isReady) return false;
    const validEntries = (entries || []).filter(({ product }) =>
      product && (product.seller_id ?? product.seller?.id) != null && Number(product.stock_quantity) > 0
    );
    if (!validEntries.length) return false;
    setItems((currentItems) => {
      const nextItems = validEntries.reduce(
        (current, entry) => mergeProduct(current, entry.product, entry.quantity),
        currentItems
      );
      persistCart(nextItems);
      return nextItems;
    });
    return true;
  };

  const updateQuantity = (productId, newQuantity) => {
    if (newQuantity <= 0) return removeFromCart(productId);
    setItems((currentItems) => {
      const nextItems = currentItems.map((item) => {
        if (String(item.product_id) !== String(productId)) return item;
        const minimum = Math.min(Number(item.min_quantity) || Number(item.quantity_step) || 1, Number(item.max_stock));
        return { ...item, quantity: tidyQuantity(Math.max(minimum, Math.min(Number(newQuantity), Number(item.max_stock)))) };
      });
      persistCart(nextItems);
      return nextItems;
    });
  };

  const removeFromCart = (productId) => {
    setItems((currentItems) => {
      const nextItems = currentItems.filter((item) => String(item.product_id) !== String(productId));
      persistCart(nextItems);
      return nextItems;
    });
  };
  const clearCart = () => saveCart([]);
  const clearSeller = (currentSellerId) => {
    setItems((currentItems) => {
      const nextItems = currentItems.filter((item) => String(item.seller_id) !== String(currentSellerId));
      persistCart(nextItems);
      return nextItems;
    });
  };

  const refreshStock = useCallback((productId, stockQuantity, isAvailable = true) => {
    const currentStock = Math.max(0, Number(stockQuantity) || 0);
    setItems((currentItems) => {
      const nextItems = currentItems.map((item) => String(item.product_id) === String(productId)
        ? { ...item, max_stock: currentStock, is_available: Boolean(isAvailable) && currentStock > 0 }
        : item);
      if (storageKey) localStorage.setItem(storageKey, JSON.stringify({ items: nextItems }));
      return nextItems;
    });
  }, [storageKey]);

  const groupMap = new Map();
  items.forEach((item) => {
    const key = String(item.seller_id ?? 'unknown');
    if (!groupMap.has(key)) {
      groupMap.set(key, { sellerId: item.seller_id ?? null, farmName: item.seller_farm_name || 'Farm', items: [], subtotal: 0 });
    }
    const group = groupMap.get(key);
    group.items.push(item);
    group.subtotal += Number(item.price_per_unit) * Number(item.quantity);
  });
  const groups = Array.from(groupMap.values()).map((group) => ({
    ...group, subtotal: Math.round(group.subtotal * 100) / 100,
  }));

  const sellerId = items[0]?.seller_id ?? null;
  const sellerFarmName = items[0]?.seller_farm_name || '';
  const subtotal = Math.round(items.reduce(
    (sum, item) => sum + Number(item.price_per_unit) * Number(item.quantity), 0
  ) * 100) / 100;
  const itemCount = items.length;

  return (
    <CartContext.Provider value={{
      items, groups, isReady, canUseCart, sellerId, sellerFarmName,
      addToCart, addItemsToCart, updateQuantity, removeFromCart, clearCart, clearSeller, refreshStock, subtotal, itemCount,
    }}>
      {children}
    </CartContext.Provider>
  );
};

export const useCart = () => useContext(CartContext);
