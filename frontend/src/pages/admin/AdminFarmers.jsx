import React, { useState, useEffect } from 'react';
import {
  CheckCircle, XCircle, AlertTriangle, ShieldCheck,
  MapPin, Phone, Mail, ArrowLeft
} from 'lucide-react';
import { Link } from 'react-router-dom';
import api from '../../services/api';

export const AdminFarmers = () => {
  const [farmers, setFarmers] = useState([]);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchFarmers();
  }, [statusFilter]);

  const fetchFarmers = async () => {
    setLoading(true);
    try {
      const url = statusFilter === 'ALL' ? '/admin/farmers' : `/admin/farmers?status_filter=${statusFilter}`;
      const res = await api.get(url);
      setFarmers(res.data || []);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const handleUpdateStatus = async (farmerId, newStatus) => {
    if (newStatus === 'REMOVED' && !window.confirm('Remove this farmer from the marketplace? Selling will be disabled while order and complaint history is retained.')) return;
    const notes = window.prompt('Add administrative note for setting status to ' + newStatus + ':') || '';
    try {
      await api.put(`/admin/farmers/${farmerId}/status`, {
        status: newStatus,
        admin_notes: notes
      });
      alert(`Farmer status updated to ${newStatus}`);
      fetchFarmers();
    } catch (err) {
      alert('Update failed: ' + (err.response?.data?.detail || err.message));
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <Link
        to="/admin/dashboard"
        className="inline-flex items-center space-x-1.5 text-xs font-semibold text-gray-500 hover:text-gray-900"
      >
        <ArrowLeft className="w-3.5 h-3.5" />
        <span>Back to Admin Dashboard</span>
      </Link>

      <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-gray-900">Farmer Verification & KYC Oversight</h1>
          <p className="text-xs text-gray-500 mt-1">Approve, restrict, or remove farmer selling access after reviewing their profile and reports.</p>
        </div>

        <div className="flex gap-2 text-xs">
          {['ALL', 'PENDING', 'APPROVED', 'SUSPENDED', 'REMOVED'].map((st) => (
            <button
              key={st}
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-1.5 rounded-lg font-bold border transition-colors ${
                statusFilter === st
                  ? 'bg-gray-900 border-gray-900 text-white'
                  : 'bg-white border-gray-200 text-gray-600 hover:bg-gray-50'
              }`}
            >
              {st}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="flex justify-center items-center py-20">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-gray-900"></div>
        </div>
      ) : farmers.length === 0 ? (
        <div className="bg-white rounded-3xl p-12 text-center border border-gray-100 shadow-xs space-y-2">
          <p className="text-sm font-semibold text-gray-700">No farmers found under this filter</p>
        </div>
      ) : (
        <div className="bg-white rounded-3xl border border-gray-100 shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-gray-50 text-gray-400 font-bold uppercase text-[11px] border-b border-gray-100">
                <tr>
                  <th className="py-3.5 px-4">Farmer & Farm Name</th>
                  <th className="py-3.5 px-4">Location</th>
                  <th className="py-3.5 px-4">Crops</th>
                  <th className="py-3.5 px-4">Delivery Radius</th>
                  <th className="py-3.5 px-4">Rating</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 text-gray-700 font-medium">
                {farmers.map((f) => (
                  <tr key={f.id} className="hover:bg-gray-50/50">
                    <td className="py-3.5 px-4">
                      <strong className="text-gray-900 block">{f.farm_name}</strong>
                      <span className="text-gray-500">{f.full_name} ({f.phone})</span>
                    </td>
                    <td className="py-3.5 px-4">
                      {f.village_town || f.district}, {f.state}
                      <span className="block text-gray-400 font-mono text-[11px]">{f.latitude}, {f.longitude}</span>
                    </td>
                    <td className="py-3.5 px-4 max-w-xs truncate">{f.main_crops || 'General Harvest'}</td>
                    <td className="py-3.5 px-4 font-bold">{f.delivery_radius_km} km</td>
                    <td className="py-3.5 px-4 font-bold text-yellow-600">{f.average_rating}★</td>
                    <td className="py-3.5 px-4">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        f.status === 'APPROVED' ? 'bg-emerald-100 text-emerald-800' :
                        f.status === 'SUSPENDED' || f.status === 'REMOVED' ? 'bg-red-100 text-red-800' : 'bg-amber-100 text-amber-800'
                      }`}>
                        {f.status}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <div className="flex flex-wrap justify-end gap-1.5">
                        {f.status !== 'APPROVED' && (
                          <button
                            onClick={() => handleUpdateStatus(f.id, 'APPROVED')}
                            className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-[11px] font-bold"
                          >
                            {f.status === 'REMOVED' ? 'Restore to marketplace' : 'Approve'}
                          </button>
                        )}
                        {f.status === 'APPROVED' && (
                          <button
                            onClick={() => handleUpdateStatus(f.id, 'SUSPENDED')}
                            className="px-2.5 py-1 bg-amber-50 hover:bg-amber-100 text-amber-700 rounded-lg text-[11px] font-bold border border-amber-200"
                          >
                            Restrict
                          </button>
                        )}
                        {f.status !== 'REMOVED' && (
                          <button
                            onClick={() => handleUpdateStatus(f.id, 'REMOVED')}
                            className="px-2.5 py-1 bg-red-50 hover:bg-red-100 text-red-600 rounded-lg text-[11px] font-bold border border-red-200"
                          >
                            Remove
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
