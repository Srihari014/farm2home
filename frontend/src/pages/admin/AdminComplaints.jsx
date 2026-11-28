import React, { useEffect, useState } from 'react';
import { ArrowLeft, ChevronDown, ChevronUp, ShieldCheck, ShieldOff } from 'lucide-react';
import { Link } from 'react-router-dom';
import api from '../../services/api';

const displayDate = (value) => value ? new Date(value).toLocaleDateString() : '-';

export const AdminComplaints = () => {
  const [data, setData] = useState({ farmers: [], unassigned: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [openFarmerId, setOpenFarmerId] = useState(null);

  const loadComplaints = async () => {
    setLoading(true);
    try {
      const response = await api.get('/admin/complaints');
      setData(response.data || { farmers: [], unassigned: [] });
      setError('');
    } catch (requestError) {
      setError(requestError.response?.data?.detail || 'Could not load farmer complaints.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadComplaints(); }, []);

  const updateFarmerStatus = async (farmer, status) => {
    const messages = {
      SUSPENDED: 'Restrict this farmer from selling? Their listings will be hidden while suspended.',
      REMOVED: 'Remove this farmer from the marketplace? Their listings and seller actions will be disabled; complaint and order history will remain available.',
      APPROVED: 'Restore this farmer to selling?',
    };
    if (!window.confirm(messages[status])) return;
    try {
      await api.put('/admin/farmers/' + farmer.id + '/status', {
        status,
        admin_notes: status === 'REMOVED' ? 'Removed from marketplace after complaint review.' : status === 'SUSPENDED' ? 'Sales restricted after complaint review.' : 'Selling restored after review.',
      });
      await loadComplaints();
    } catch (requestError) {
      window.alert(requestError.response?.data?.detail || 'Could not update farmer selling access.');
    }
  };

  return <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
    <Link to="/admin/dashboard" className="inline-flex items-center gap-2 text-xs font-semibold text-gray-500 hover:text-gray-900"><ArrowLeft size={14} />Back to Admin Dashboard</Link>
    <header>
      <span className="text-[10px] uppercase tracking-[.18em] text-amber-700 font-bold">Grower oversight</span>
      <h1 className="text-2xl font-extrabold text-gray-900 mt-1">Farmer complaints</h1>
      <p className="text-sm text-gray-500 mt-1">Review reports alongside each farm's current harvest and recent sales history.</p>
    </header>

    {error && <div className="rounded-xl bg-red-50 border border-red-200 p-4 text-sm text-red-700">{error}</div>}
    {loading ? <div className="py-16 text-center text-sm text-gray-500">Loading complaint history...</div> :
      !data.farmers?.length && !data.unassigned?.length ? <div className="rounded-2xl bg-white border p-10 text-center text-sm text-gray-500">No farmer complaints have been filed.</div> :
      <div className="space-y-4">
        {(data.farmers || []).map((group) => {
          const farmer = group.farmer;
          const expanded = openFarmerId === farmer.id;
          return <article key={farmer.id} className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
            <div className="p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-lg font-bold text-gray-900">{farmer.farm_name}</h2>
                  <span className={'rounded-full px-2.5 py-1 text-[10px] font-bold ' + (farmer.status === 'SUSPENDED' || farmer.status === 'REMOVED' ? 'bg-red-100 text-red-700' : 'bg-emerald-100 text-emerald-800')}>{farmer.status}</span>
                  <span className="rounded-full bg-amber-100 text-amber-800 px-2.5 py-1 text-[10px] font-bold">{group.complaint_count} complaint{group.complaint_count === 1 ? '' : 's'}</span>
                </div>
                <p className="text-xs text-gray-500 mt-1">{farmer.full_name} | {farmer.district}, {farmer.state} | {farmer.email} | {farmer.phone}</p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button onClick={() => updateFarmerStatus(farmer, farmer.status === 'APPROVED' ? 'SUSPENDED' : 'APPROVED')} className={'inline-flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-bold ' + (farmer.status === 'APPROVED' ? 'bg-red-50 border border-red-200 text-red-700' : 'bg-emerald-700 text-white')}>
                  {farmer.status === 'APPROVED' ? <><ShieldOff size={14} />Restrict from selling</> : <><ShieldCheck size={14} />{farmer.status === 'REMOVED' ? 'Restore to marketplace' : 'Restore selling'}</>}
                </button>
                {farmer.status !== 'REMOVED' && <button onClick={() => updateFarmerStatus(farmer, 'REMOVED')} className="rounded-lg border border-red-200 bg-white px-3 py-2 text-xs font-bold text-red-700">Remove from marketplace</button>}
                <button onClick={() => setOpenFarmerId(expanded ? null : farmer.id)} className="inline-flex items-center gap-2 rounded-lg border border-gray-200 px-3 py-2 text-xs font-bold text-gray-700">
                  {expanded ? 'Hide history' : 'View farmer history'}{expanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                </button>
              </div>
            </div>

            {expanded && <div className="border-t bg-gray-50/70 p-5 space-y-5">
              <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                <div className="rounded-xl bg-white border p-3"><strong className="block text-gray-400 uppercase text-[9px]">Farmer</strong>{farmer.full_name}</div>
                <div className="rounded-xl bg-white border p-3"><strong className="block text-gray-400 uppercase text-[9px]">Farm location</strong>{farmer.farm_address || [farmer.village_town, farmer.district, farmer.state].filter(Boolean).join(', ')}</div>
                <div className="rounded-xl bg-white border p-3"><strong className="block text-gray-400 uppercase text-[9px]">Crops grown</strong>{farmer.main_crops || 'Not provided'}</div>
                <div className="rounded-xl bg-white border p-3"><strong className="block text-gray-400 uppercase text-[9px]">Farmer since</strong>{displayDate(farmer.created_at)}</div>
              </div>

              <section className="space-y-2">
                <h3 className="font-bold text-sm text-gray-800">Complaint reports</h3>
                {group.complaints.map((complaint) => <div key={complaint.id} className="rounded-xl border bg-white p-4">
                  <div className="flex flex-wrap justify-between gap-2"><strong className="text-sm">{complaint.subject}</strong><span className="text-[10px] text-gray-500">{complaint.status} | {displayDate(complaint.created_at)}</span></div>
                  <p className="text-xs text-gray-600 mt-2 whitespace-pre-line">{complaint.description}</p>
                  <p className="text-[10px] text-gray-400 mt-2">From {complaint.customer_name} | Order {complaint.order_number || 'not linked'}</p>
                  {complaint.admin_notes && <p className="text-[10px] text-amber-700 mt-1">Admin note: {complaint.admin_notes}</p>}
                </div>)}
              </section>

              <section className="space-y-2">
                <h3 className="font-bold text-sm text-gray-800">Harvest listing history</h3>
                {!group.harvest_history.length ? <p className="text-xs text-gray-500">No harvest listings found.</p> : <div className="overflow-x-auto rounded-xl border bg-white"><table className="w-full text-left text-xs"><thead className="bg-gray-100 text-gray-500"><tr><th className="p-3">Harvest</th><th className="p-3">Harvest date</th><th className="p-3">Price</th><th className="p-3">Stock</th><th className="p-3">Listing status</th></tr></thead><tbody className="divide-y">{group.harvest_history.map((item) => <tr key={item.id}><td className="p-3 font-semibold">{item.name}</td><td className="p-3">{displayDate(item.harvest_date)}</td><td className="p-3">&#8377;{Number(item.price_per_unit || 0).toFixed(2)} / {item.unit}</td><td className="p-3">{item.stock_quantity} {item.unit}</td><td className="p-3">{farmer.status === 'APPROVED' && item.is_available && item.is_approved ? 'Live' : 'Not selling'}</td></tr>)}</tbody></table></div>}
              </section>

              <section className="space-y-2">
                <h3 className="font-bold text-sm text-gray-800">Recent orders and harvests</h3>
                {!group.recent_orders.length ? <p className="text-xs text-gray-500">No orders found.</p> : <div className="space-y-2">{group.recent_orders.map((order) => <div key={order.order_number} className="rounded-xl border bg-white p-3 flex flex-col sm:flex-row sm:justify-between gap-2 text-xs"><span><strong>#{order.order_number}</strong> | {order.items.map((item) => item.product_name + ' (' + item.quantity + ' ' + item.unit + ')').join(', ')}</span><span className="text-gray-500">{order.status} | {displayDate(order.created_at)}</span></div>)}</div>}
              </section>
              <p className="text-[10px] text-gray-400">Restricting sales hides this farmer's listings and blocks seller actions. Historical records are retained.</p>
            </div>}
          </article>;
        })}
        {!!data.unassigned?.length && <section className="bg-white rounded-2xl border p-5 space-y-3"><h2 className="font-bold text-gray-800">Complaints without a linked farmer</h2>{data.unassigned.map((complaint) => <article key={complaint.id} className="border rounded-xl p-3 text-xs"><strong>{complaint.subject}</strong><p className="mt-1 text-gray-600">{complaint.description}</p><p className="mt-1 text-gray-400">{complaint.customer_name} | {displayDate(complaint.created_at)}</p></article>)}</section>}
      </div>
    }
  </div>;
};
