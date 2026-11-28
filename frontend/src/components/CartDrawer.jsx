import React from 'react';
import { ArrowRight, Minus, Plus, ShoppingBag, Trash2, X } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';

const money = (value) => 'Rs. ' + Number(value || 0).toFixed(2);

export const CartDrawer = ({ onClose }) => {
  const { groups, updateQuantity, removeFromCart, clearCart, itemCount, subtotal } = useCart();
  const { user } = useAuth();
  const navigate = useNavigate();

  const checkoutFarm = (sellerId) => {
    const path = '/checkout?seller_id=' + encodeURIComponent(sellerId);
    onClose();
    navigate(user ? path : '/login?redirect=' + encodeURIComponent(path));
  };

  return <div className="fixed inset-0 z-[80] flex items-center justify-center p-3 sm:p-6" role="dialog" aria-modal="true" aria-label="Your basket">
    <button className="absolute inset-0 bg-slate-950/45" onClick={onClose} aria-label="Close basket" />
    <section className="basket-pop-in relative flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl border border-[#e6e7df] bg-[#fbfaf6] shadow-2xl">
      <header className="flex items-center justify-between gap-3 border-b border-[#e6e7df] bg-white px-5 py-4 sm:px-6">
        <div><span className="text-[10px] font-bold uppercase tracking-[.18em] text-[#80907b]">Farm2Home basket</span><h2 className="mt-1 font-serif text-2xl text-[#244735]">Your basket <span className="font-sans text-sm text-gray-400">({itemCount})</span></h2></div>
        <div className="flex items-center gap-2">{!!itemCount && <button onClick={clearCart} className="inline-flex items-center gap-1.5 rounded-lg border border-red-100 px-3 py-2 text-[10px] font-bold text-red-700 hover:bg-red-50"><Trash2 size={13} />Clear all</button>}<button onClick={onClose} className="rounded-full p-2 text-gray-500 hover:bg-gray-100" aria-label="Close basket"><X size={19} /></button></div>
      </header>
      <div className="flex-1 overflow-y-auto px-4 py-4 sm:px-5">
        {!groups.length ? <div className="flex min-h-64 flex-col items-center justify-center text-center"><ShoppingBag size={34} className="text-[#718768]" /><p className="mt-3 font-semibold text-[#244735]">Your basket is empty</p><button onClick={onClose} className="mt-3 text-xs font-bold text-emerald-800">Keep browsing</button></div> :
          <div className="space-y-4">{groups.map((group) => <article key={group.sellerId || group.farmName} className="overflow-hidden rounded-2xl border border-[#e4e5dc] bg-white">
            <div className="border-b border-gray-100 bg-[#f4f5ee] px-4 py-3"><span className="text-[9px] font-bold uppercase tracking-wider text-gray-400">From this farm</span><strong className="mt-0.5 block text-sm text-[#294536]">{group.farmName}</strong></div>
            <div className="divide-y divide-gray-100">{group.items.map((item) => <div key={item.product_id} className="flex gap-3 p-3 sm:p-4">
              <img src={item.image} alt={item.name} className="h-14 w-14 shrink-0 rounded-lg bg-gray-100 object-cover" onError={(event) => { event.currentTarget.style.display = 'none'; }} />
              <div className="min-w-0 flex-1"><strong className="block truncate text-xs text-gray-800">{item.name}</strong><small className="text-[10px] text-gray-500">{money(item.price_per_unit)} / {item.unit}</small>
                <div className="mt-2 flex items-center gap-2"><div className="flex items-center rounded-lg border border-gray-200"><button aria-label={'Decrease ' + item.name} disabled={Number(item.quantity) <= Number(item.min_quantity || item.quantity_step || 1)} onClick={() => updateQuantity(item.product_id, Number((Number(item.quantity) - Number(item.quantity_step || 1)).toFixed(3)))} className="px-2 py-1 text-xs disabled:opacity-30"><Minus size={12} /></button><span className="min-w-14 text-center text-[10px] font-bold">{Number(item.quantity).toLocaleString()} {item.unit}</span><button aria-label={'Increase ' + item.name} disabled={Number(item.quantity) >= Number(item.max_stock)} onClick={() => updateQuantity(item.product_id, Number((Number(item.quantity) + Number(item.quantity_step || 1)).toFixed(3)))} className="px-2 py-1 text-xs disabled:opacity-30"><Plus size={12} /></button></div><button onClick={() => removeFromCart(item.product_id)} className="rounded-md p-1.5 text-gray-400 hover:text-red-600" aria-label={'Remove ' + item.name}><Trash2 size={13} /></button><strong className="ml-auto text-xs text-gray-800">{money(Number(item.quantity) * Number(item.price_per_unit))}</strong></div>
              </div>
            </div>)}</div>
            <div className="flex items-center justify-between border-t border-gray-100 px-4 py-3"><span className="text-xs text-gray-500">Farm subtotal</span><strong className="text-sm text-[#244735]">{money(group.subtotal)}</strong></div>
            <div className="px-4 pb-4"><button onClick={() => checkoutFarm(group.sellerId)} className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#244938] px-4 py-3 text-xs font-bold text-white">Checkout this farm <ArrowRight size={14} /></button></div>
          </article>)}</div>}
      </div>
      {!!groups.length && <footer className="border-t border-[#e6e7df] bg-white px-5 py-4 sm:px-6"><div className="flex justify-between text-xs text-gray-500"><span>Basket total across {groups.length} {groups.length === 1 ? 'farm' : 'farms'}</span><strong className="text-base text-[#244735]">{money(subtotal)}</strong></div><p className="mt-2 text-[10px] leading-4 text-gray-400">Check out each farm separately. Delivery and basket offers are calculated at checkout.</p></footer>}
    </section>
  </div>;
};
