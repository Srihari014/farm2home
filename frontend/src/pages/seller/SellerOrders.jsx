import React, { useState, useEffect } from 'react';
import {
  Package, Clock, CheckCircle, XCircle, MapPin, Phone,
  Filter, ArrowRight, Eye, RefreshCw
} from 'lucide-react';
import api from '../../services/api';

export const SellerOrders = () => {
  const [orders, setOrders] = useState([]);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchOrders();
  }, [statusFilter]);

  const fetchOrders = async () => {
    setLoading(true);
    try {
      const url = statusFilter === 'ALL' ? '/seller/orders' : `/seller/orders?status_filter=${statusFilter}`;
      const res = await api.get(url);
      setOrders(res.data || []);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const handleUpdateStatus = async (orderId, newStatus) => {
    let note = '';
    if (newStatus === 'REJECTED_BY_SELLER') {
      note = prompt('Specify rejection reason (crop damage, out of stock):');
      if (!note) return;
    }

    try {
      await api.put(`/seller/orders/${orderId}/status`, { status: newStatus, note });
      alert(`Order updated to ${newStatus.replace(/_/g, ' ')}`);
      fetchOrders();
    } catch (err) {
      alert('Update failed: ' + (err.response?.data?.detail || err.message));
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-gray-900">
            Incoming Consumer Orders
          </h1>
          <p className="text-xs sm:text-sm text-gray-500 mt-1">
            Fulfill orders, view delivery addresses, and update preparation milestones.
          </p>
        </div>

        {/* Filter Pills */}
        <div className="flex flex-wrap gap-2 text-xs">
          {['ALL', 'ORDER_PLACED', 'ACCEPTED_BY_SELLER', 'PREPARING', 'OUT_FOR_DELIVERY', 'DELIVERED', 'REJECTED_BY_SELLER'].map((st) => (
            <button
              key={st}
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-1.5 rounded-lg font-bold border transition-colors ${
                statusFilter === st
                  ? 'bg-emerald-600 border-emerald-600 text-white shadow-2xs'
                  : 'bg-white border-gray-200 text-gray-600 hover:bg-gray-50'
              }`}
            >
              {st.replace(/_/g, ' ')}
            </button>
          ))}
        </div>
      </div>

      {/* Orders List */}
      {loading ? (
        <div className="flex justify-center items-center py-20">
          <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-emerald-600"></div>
        </div>
      ) : orders.length === 0 ? (
        <div className="bg-white rounded-3xl p-12 text-center border border-gray-100 shadow-xs space-y-2">
          <span className="text-4xl">📦</span>
          <p className="text-base font-bold text-gray-800">No orders found for this status</p>
        </div>
      ) : (
        <div className="space-y-4">
          {orders.map((o) => (
            <div
              key={o.id}
              className="bg-white rounded-3xl border border-gray-100 shadow-xs p-6 space-y-4"
            >
              <div className="flex flex-col sm:flex-row justify-between sm:items-center pb-4 border-b border-gray-100 gap-2">
                <div>
                  <div className="flex items-center space-x-2">
                    <span className="font-extrabold text-gray-900 text-base">Order #{o.order_number}</span>
                    <span className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full ${
                      o.status === 'DELIVERED' ? 'bg-emerald-100 text-emerald-800' :
                      o.status === 'REJECTED_BY_SELLER' || o.status === 'CANCELLED' ? 'bg-red-100 text-red-800' : 'bg-amber-100 text-amber-800'
                    }`}>
                      {o.status.replace(/_/g, ' ')}
                    </span>
                  </div>
                  <p className="text-xs text-gray-500 mt-1">
                    Scheduled Window: <strong className="text-gray-800">{o.scheduled_delivery_date} ({o.scheduled_delivery_time_slot})</strong>
                  </p>
                </div>

                <div className="flex items-center space-x-3">
                  <span className="text-xl font-extrabold text-emerald-800">₹{o.subtotal}</span>
                  <span className="text-xs text-gray-400 font-medium">(Subtotal)</span>
                </div>
              </div>

              {/* Destination & Contact */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                <div className="bg-gray-50 p-3.5 rounded-xl space-y-1">
                  <span className="font-bold text-gray-500 uppercase block">Consumer & Address</span>
                  <p className="font-bold text-gray-900">{o.consumer_name} ({o.consumer_phone})</p>
                  <p className="text-gray-600 flex items-start space-x-1">
                    <MapPin className="w-3.5 h-3.5 text-gray-400 shrink-0 mt-0.5" />
                    <span>{o.delivery_address}</span>
                  </p>
                </div>

                <div className="bg-gray-50 p-3.5 rounded-xl space-y-1">
                  <span className="font-bold text-gray-500 uppercase block">Order Items</span>
                  <div className="divide-y divide-gray-200">
                    {o.items.map((it) => (
                      <div key={it.id} className="py-1 flex justify-between">
                        <span>{it.product_name} ({it.quantity} {it.unit})</span>
                        <span className="font-bold">₹{it.total_price}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Action Buttons Toolbar */}
              <div className="pt-3 border-t border-gray-100 flex flex-wrap items-center justify-between gap-3">
                <span className="text-xs text-gray-400">
                  Payment Status: <strong className="text-gray-700">{o.payment_status}</strong>
                </span>

                <div className="flex flex-wrap items-center gap-2">
                  {o.status === 'ORDER_PLACED' && (
                    <>
                      <button
                        onClick={() => handleUpdateStatus(o.id, 'ACCEPTED_BY_SELLER')}
                        className="px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold shadow-2xs"
                      >
                        Accept Order
                      </button>
                      <button
                        onClick={() => handleUpdateStatus(o.id, 'REJECTED_BY_SELLER')}
                        className="px-3.5 py-1.5 bg-red-50 hover:bg-red-100 text-red-600 rounded-xl text-xs font-bold border border-red-200"
                      >
                        Reject & Restock
                      </button>
                    </>
                  )}

                  {o.status === 'ACCEPTED_BY_SELLER' && (
                    <button
                      onClick={() => handleUpdateStatus(o.id, 'PREPARING')}
                      className="px-3.5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold shadow-2xs"
                    >
                      Start Harvesting / Packing
                    </button>
                  )}

                  {o.status === 'PREPARING' && (
                    <button
                      onClick={() => handleUpdateStatus(o.id, 'OUT_FOR_DELIVERY')}
                      className="px-3.5 py-1.5 bg-purple-600 hover:bg-purple-700 text-white rounded-xl text-xs font-bold shadow-2xs"
                    >
                      Dispatch for Delivery
                    </button>
                  )}

                  {o.status === 'OUT_FOR_DELIVERY' && (
                    <button
                      onClick={() => handleUpdateStatus(o.id, 'DELIVERED')}
                      className="px-3.5 py-1.5 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl text-xs font-bold shadow-2xs"
                    >
                      Mark as Delivered
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
