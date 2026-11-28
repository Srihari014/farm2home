import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Search, SlidersHorizontal, X } from 'lucide-react';
import api from '../../services/api';

const EMPTY_FILTERS = { item: '', farmer: '', producer: '', minPrice: '', maxPrice: '', status: 'ALL' };

export const AdminProducts = () => {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState(EMPTY_FILTERS);

  useEffect(() => { fetchProducts(); }, []);

  const fetchProducts = async () => {
    setLoading(true);
    try {
      const res = await api.get('/admin/products');
      setProducts(res.data || []);
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  const filteredProducts = useMemo(() => products.filter((product) => {
    const itemName = String(product.name || '').toLowerCase();
    const farmerName = String(product.farmer_name || '').toLowerCase();
    const producerName = String(product.producer_name || '').toLowerCase();
    const itemMatches = itemName.includes(filters.item.trim().toLowerCase());
    const farmerMatches = farmerName.includes(filters.farmer.trim().toLowerCase());
    const producerMatches = producerName.includes(filters.producer.trim().toLowerCase());
    const price = Number(product.price_per_unit || 0);
    const minMatches = filters.minPrice === '' || price >= Number(filters.minPrice);
    const maxMatches = filters.maxPrice === '' || price <= Number(filters.maxPrice);
    const statusMatches = filters.status === 'ALL' || (filters.status === 'APPROVED' ? product.is_approved : !product.is_approved);
    return itemMatches && farmerMatches && producerMatches && minMatches && maxMatches && statusMatches;
  }), [products, filters]);

  const setFilter = (field, value) => setFilters((current) => ({ ...current, [field]: value }));
  const hasFilters = Object.entries(filters).some(([key, value]) => value !== EMPTY_FILTERS[key]);

  const handleToggleApproval = async (product) => {
    try {
      await api.put(`/admin/products/${product.id}/approval`, { is_approved: !product.is_approved });
      setProducts((current) => current.map((item) => item.id === product.id ? { ...item, is_approved: !product.is_approved } : item));
    } catch (error) {
      window.alert('Moderation failed: ' + (error.response?.data?.detail || error.message));
    }
  };

  return <div className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
    <Link to="/admin/dashboard" className="inline-flex items-center gap-1.5 text-xs font-semibold text-gray-500 hover:text-gray-900"><ArrowLeft className="h-3.5 w-3.5" /><span>Back to Admin Dashboard</span></Link>
    <header><h1 className="text-2xl font-extrabold text-gray-900">Crop Listings Moderation</h1><p className="mt-1 text-xs text-gray-500">Review farm produce listings and remove fraudulent or inappropriate posts.</p></header>

    <section className="space-y-4 rounded-2xl border border-gray-100 bg-white p-4 shadow-sm sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2"><div className="flex items-center gap-2"><SlidersHorizontal size={16} className="text-emerald-700" /><h2 className="text-sm font-bold text-gray-800">Filter listings</h2></div><span className="text-[11px] text-gray-500">Showing {filteredProducts.length} of {products.length}</span></div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <label className="text-[10px] font-bold uppercase tracking-wide text-gray-500">Item name<div className="relative mt-1"><Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" /><input value={filters.item} onChange={(event) => setFilter('item', event.target.value)} placeholder="Search produce" className="w-full rounded-lg border border-gray-200 py-2 pl-9 pr-3 text-xs font-normal normal-case outline-none focus:border-emerald-500" /></div></label>
        <label className="text-[10px] font-bold uppercase tracking-wide text-gray-500">Farmer / farm name<input value={filters.farmer} onChange={(event) => setFilter('farmer', event.target.value)} placeholder="Search farm or farmer" className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2 text-xs font-normal normal-case outline-none focus:border-emerald-500" /></label>
        <label className="text-[10px] font-bold uppercase tracking-wide text-gray-500">Producer name<input value={filters.producer} onChange={(event) => setFilter('producer', event.target.value)} placeholder="Search producer account" className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2 text-xs font-normal normal-case outline-none focus:border-emerald-500" /></label>
        <label className="text-[10px] font-bold uppercase tracking-wide text-gray-500">Minimum price ({String.fromCodePoint(8377)})<input type="number" min="0" value={filters.minPrice} onChange={(event) => setFilter('minPrice', event.target.value)} placeholder="No minimum" className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2 text-xs font-normal normal-case outline-none focus:border-emerald-500" /></label>
        <label className="text-[10px] font-bold uppercase tracking-wide text-gray-500">Maximum price ({String.fromCodePoint(8377)})<input type="number" min="0" value={filters.maxPrice} onChange={(event) => setFilter('maxPrice', event.target.value)} placeholder="No maximum" className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2 text-xs font-normal normal-case outline-none focus:border-emerald-500" /></label>
        <label className="text-[10px] font-bold uppercase tracking-wide text-gray-500">Listing status<select value={filters.status} onChange={(event) => setFilter('status', event.target.value)} className="mt-1 w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs font-normal normal-case outline-none focus:border-emerald-500"><option value="ALL">All statuses</option><option value="APPROVED">Approved</option><option value="REJECTED">Rejected</option></select></label>
      </div>
      {hasFilters && <button onClick={() => setFilters(EMPTY_FILTERS)} className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-800 hover:text-emerald-950"><X size={13} />Clear filters</button>}
    </section>

    {loading ? <div className="flex items-center justify-center py-20"><div className="h-8 w-8 animate-spin rounded-full border-b-2 border-gray-900" /></div> : !filteredProducts.length ? <p className="rounded-2xl border border-gray-100 bg-white py-10 text-center text-xs text-gray-500">{products.length ? 'No listings match these filters.' : 'No products found.'}</p> :
      <div className="overflow-hidden rounded-3xl border border-gray-100 bg-white shadow-sm"><div className="overflow-x-auto"><table className="w-full min-w-[900px] text-left text-xs"><thead className="border-b border-gray-100 bg-gray-50 text-[11px] font-bold uppercase text-gray-400"><tr><th className="px-4 py-3">Produce name</th><th className="px-4 py-3">Category</th><th className="px-4 py-3">Farmer / farm</th><th className="px-4 py-3">Producer</th><th className="px-4 py-3">Price / unit</th><th className="px-4 py-3">Stock</th><th className="px-4 py-3">Status</th><th className="px-4 py-3 text-right">Moderation</th></tr></thead><tbody className="divide-y divide-gray-100 font-medium text-gray-700">{filteredProducts.map((product) => <tr key={product.id} className="hover:bg-gray-50/60"><td className="px-4 py-3 font-bold text-gray-900">{product.name}</td><td className="px-4 py-3">{product.category_name}</td><td className="px-4 py-3 text-emerald-800">{product.farmer_name || '?'}</td><td className="px-4 py-3">{product.producer_name || '?'}</td><td className="px-4 py-3 font-bold">{String.fromCodePoint(8377)}{Number(product.price_per_unit).toLocaleString('en-IN')} / {product.unit}</td><td className="px-4 py-3">{product.stock_quantity} {product.unit}</td><td className="px-4 py-3"><span className={'rounded-full px-2 py-0.5 text-[10px] font-bold ' + (product.is_approved ? 'bg-emerald-100 text-emerald-800' : 'bg-red-100 text-red-800')}>{product.is_approved ? 'Approved' : 'Rejected'}</span></td><td className="px-4 py-3 text-right"><button onClick={() => handleToggleApproval(product)} className={'rounded-lg border px-3 py-1 text-[11px] font-bold ' + (product.is_approved ? 'border-red-200 bg-red-50 text-red-600 hover:bg-red-100' : 'border-emerald-600 bg-emerald-600 text-white hover:bg-emerald-700')}>{product.is_approved ? 'Reject Listing' : 'Approve Listing'}</button></td></tr>)}</tbody></table></div></div>}
  </div>;
};
