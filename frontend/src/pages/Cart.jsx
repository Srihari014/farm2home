import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, ShoppingBag, Trash2 } from 'lucide-react';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';

const fallbackImage = (item) => {
  const name = (item.name || '').toLowerCase();
  if (name.includes('ginger')) return 'https://opasbizz.in/api/uploads/ginger.jpg';
  if (name.includes('mosambi') || name.includes('sweet lime')) return 'https://dukaan.b-cdn.net/700x700/webp/281547/e817926d-3fe2-4c9c-b67a-85f21b40c93e.png';
  if (name.includes('okra') || name.includes('bhindi')) return 'https://dukaan.b-cdn.net/700x700/webp/201462/e8359db0-9ba5-4061-99d3-3d7121a857d9.png';
  if (name.includes('brinjal') || name.includes('eggplant')) return 'https://2.wlimg.com/product_images/bc-500/2026/1/14429886/fresh-brinjal-1768629359-8539858.jpeg';
  if (name.includes('bottle gourd') || name.includes('sorakaya')) return 'https://organicmandya.com/cdn/shop/files/BottleGourd.jpg?v=1757077759';
  if (name.includes('ridge gourd') || name.includes('beerakaya')) return 'https://satvafarm.com/cdn/shop/products/8.png?v=1662796625&width=900';
  if (item.category_name?.toLowerCase().includes('fruit')) return 'https://images.unsplash.com/photo-1619566636858-adf3ef46400b?w=500';
  if (item.category_name?.toLowerCase().includes('grain')) return 'https://images.unsplash.com/photo-1586201375761-83865001e31c?w=500';
  return 'https://images.unsplash.com/photo-1540420773420-3366772f4999?w=500';
};
const preferredImage = (item) => {
  const name = (item.name || '').toLowerCase();
  if (name.includes('ginger')) return 'https://opasbizz.in/api/uploads/ginger.jpg';
  if (name.includes('mosambi') || name.includes('sweet lime')) return 'https://dukaan.b-cdn.net/700x700/webp/281547/e817926d-3fe2-4c9c-b67a-85f21b40c93e.png';
  if (name.includes('okra') || name.includes('bhindi')) return 'https://dukaan.b-cdn.net/700x700/webp/201462/e8359db0-9ba5-4061-99d3-3d7121a857d9.png';
  if (name.includes('brinjal') || name.includes('eggplant')) return 'https://2.wlimg.com/product_images/bc-500/2026/1/14429886/fresh-brinjal-1768629359-8539858.jpeg';
  if (name.includes('bottle gourd') || name.includes('sorakaya')) return 'https://organicmandya.com/cdn/shop/files/BottleGourd.jpg?v=1757077759';
  if (name.includes('ridge gourd') || name.includes('beerakaya')) return 'https://satvafarm.com/cdn/shop/products/8.png?v=1662796625&width=900';
  if (name.includes('drumstick')) return 'https://ultracarepro.in/cdn/shop/articles/6.jpg?v=1726625874&width=900';
  if (name.includes('guava')) return 'https://img500.exportersindia.com/product_images/bc-500/2025/1/13671462/fresh-allahabad-safeda-guava-1737092298-7805380.jpeg';
  if (name.includes('papaya')) return 'https://www.azistore.in/static/images/fruits/papaya.png';
  if (name.includes('pomegranate')) return 'https://images.unsplash.com/photo-1590590472679-c56e0ffea277?w=500';
  if (name.includes('custard apple')) return 'https://im.pluckk.in/unsafe/1200x0/uploads/3153-untitled-design-61.jpg';
  if (name.includes('groundnut oil')) return 'https://thechakkico.com/cdn/shop/files/IMG-3785.png?v=1739993477&width=900';
  return item.image || fallbackImage(item);
};
const money = (value) => 'Rs.' + Number(value || 0).toFixed(2);

const QuantityControl = ({ item, onChange }) => {
  const step = Number(item.quantity_step) || 1;
  const minimum = Math.min(Number(item.min_quantity) || step, Number(item.max_stock) || step);
  const quantity = Number(item.quantity);
  const maximum = Number(item.max_stock) || Infinity;
  return <div className="flex items-center border border-gray-200 rounded-xl bg-gray-50">
    <button type="button" aria-label={'Remove one ' + item.name} disabled={quantity <= minimum} onClick={() => onChange(item.product_id, Number((quantity - step).toFixed(3)))} className="px-2.5 py-1 text-gray-600 hover:text-emerald-600 font-bold disabled:opacity-35">-</button>
    <span className="px-2 sm:px-3 py-1 font-bold text-xs sm:text-sm text-gray-900">{quantity.toLocaleString()} {item.unit}</span>
    <button type="button" aria-label={'Add one ' + item.name} disabled={quantity >= maximum} onClick={() => onChange(item.product_id, Number((quantity + step).toFixed(3)))} className="px-2.5 py-1 text-gray-600 hover:text-emerald-600 font-bold disabled:opacity-35">+</button>
  </div>;
};

export const Cart = () => {
  const { groups, isReady, clearCart, updateQuantity, removeFromCart, subtotal, itemCount } = useCart();
  const { user } = useAuth();
  const navigate = useNavigate();

  if (!isReady) return <div className="py-24 text-center text-sm text-gray-500">Loading your basket...</div>;
  if (groups.length === 0) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-20 text-center space-y-4">
        <div className="w-16 h-16 mx-auto rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center"><ShoppingBag className="w-8 h-8" /></div>
        <h2 className="text-2xl font-extrabold text-gray-900">Your shopping cart is empty</h2>
        <p className="text-sm text-gray-500 max-w-sm mx-auto">Explore fresh vegetables, fruits, grains, and spices directly from nearby farmers.</p>
        <Link to="/products" className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-emerald-700 text-white font-bold text-sm no-underline">
          <span>Browse Fresh Produce</span><ArrowRight className="w-4 h-4" />
        </Link>
      </div>
    );
  }

  const checkoutFarm = (sellerId) => {
    const checkoutPath = '/checkout?seller_id=' + encodeURIComponent(sellerId);
    navigate(user ? checkoutPath : '/login?redirect=' + encodeURIComponent(checkoutPath));
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div className="flex justify-between items-center pb-4 border-b border-gray-100">
        <div>
          <h1 className="text-2xl font-extrabold text-gray-900">Your Harvest Cart</h1>
          <p className="text-xs text-gray-500 mt-1">{itemCount} {itemCount === 1 ? 'item' : 'items'} across {groups.length} {groups.length === 1 ? 'farm' : 'farms'}</p>
        </div>
        <button onClick={clearCart} className="text-xs text-gray-400 hover:text-red-600 flex items-center gap-1"><Trash2 className="w-3.5 h-3.5" /><span>Clear All</span></button>
      </div>

      <div className="space-y-6">
        {groups.map((group) => (
          <section key={group.sellerId ?? group.farmName} className="rounded-2xl border border-gray-100 bg-white shadow-sm overflow-hidden">
            <div className="px-5 py-4 border-b border-gray-100 flex flex-wrap items-center justify-between gap-3 bg-[#fbfaf6]">
              <div>
                <span className="text-[10px] uppercase tracking-wider text-gray-400">Fulfilled by</span>
                <h2 className="font-bold text-gray-900">{group.farmName}</h2>
                <p className="text-[11px] text-gray-500">{group.items.length} {group.items.length === 1 ? 'item' : 'items'} &middot; one order from this farm</p>
              </div>
              <button onClick={() => checkoutFarm(group.sellerId)} className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold">
                <span>Checkout this farm</span><ArrowRight className="w-4 h-4" />
              </button>
            </div>
            <div className="divide-y divide-gray-100">
              {group.items.map((item) => (
                <div key={item.product_id} className="p-4 sm:p-5 flex items-center gap-4 justify-between">
                  <div className="flex items-center gap-4 min-w-0">
                    <img src={preferredImage(item)} alt={item.name}
                      onError={(event) => {
                        if (event.currentTarget.dataset.fallbackApplied) return;
                        event.currentTarget.dataset.fallbackApplied = 'true';
                        event.currentTarget.src = fallbackImage(item);
                      }}
                      className="w-16 h-16 sm:w-20 sm:h-20 rounded-xl object-cover border border-gray-100 shrink-0 bg-gray-50" />
                    <div className="min-w-0">
                      <h3 className="font-bold text-gray-900 text-sm sm:text-base">{item.name}</h3>
                      <span className="text-xs text-gray-500">{money(item.price_per_unit)} per {item.unit}</span>
                      <span className="text-[11px] text-gray-400 block mt-0.5">Stock limit: {item.max_stock} {item.unit}</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 sm:gap-4 shrink-0">
                    <QuantityControl item={item} onChange={updateQuantity} />
                    <span className="font-extrabold text-sm text-gray-900 min-w-[68px] text-right">{money(Number(item.price_per_unit) * Number(item.quantity))}</span>
                    <button aria-label={'Remove ' + item.name + ' from cart'} onClick={() => removeFromCart(item.product_id)} className="p-1.5 text-gray-400 hover:text-red-600 rounded-lg"><Trash2 className="w-4 h-4" /></button>
                  </div>
                </div>
              ))}
            </div>
            <div className="px-5 py-3 border-t border-gray-100 flex justify-between text-sm"><span className="text-gray-500">Farm subtotal</span><strong className="text-gray-900">{money(group.subtotal)}</strong></div>
          </section>
        ))}
      </div>

      <div className="bg-white p-6 rounded-2xl border border-gray-100 shadow-sm space-y-4">
        <h3 className="text-base font-bold text-gray-900">Basket summary</h3>
        <div className="flex justify-between text-sm text-gray-600">
          <span>Produce subtotal ({itemCount} {itemCount === 1 ? 'item' : 'items'})</span><strong className="text-gray-900">{money(subtotal)}</strong>
        </div>
        <p className="text-xs leading-5 text-gray-500">Check out each farm separately. Delivery and service charges are calculated for each farm order.</p>
        <Link to="/products" className="inline-flex items-center gap-2 text-xs font-bold text-emerald-700 no-underline"><span>Continue shopping</span><ArrowRight className="w-3.5 h-3.5" /></Link>
      </div>
    </div>
  );
};
