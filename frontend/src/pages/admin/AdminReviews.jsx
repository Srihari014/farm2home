import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Star, ShieldAlert, Eye, EyeOff } from 'lucide-react';
import api from '../../services/api';

export const AdminReviews = () => {
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchReportedReviews();
  }, []);

  const fetchReportedReviews = async () => {
    setLoading(true);
    try {
      const res = await api.get('/admin/reviews/reported');
      setReviews(res.data || []);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const handleToggleVisibility = async (id, isHidden) => {
    try {
      await api.put(`/admin/reviews/${id}/visibility`, {
        is_hidden_by_admin: !isHidden
      });
      fetchReportedReviews();
    } catch (err) {
      alert('Failed: ' + (err.response?.data?.detail || err.message));
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <Link
        to="/admin/dashboard"
        className="inline-flex items-center space-x-1.5 text-xs font-semibold text-gray-500 hover:text-gray-900"
      >
        <ArrowLeft className="w-3.5 h-3.5" />
        <span>Back to Admin Dashboard</span>
      </Link>

      <div>
        <h1 className="text-2xl font-extrabold text-gray-900">Reported Reviews & Complaints</h1>
        <p className="text-xs text-gray-500 mt-1">Review flagged buyer feedback and protect farmers from fraudulent or abusive comments.</p>
      </div>

      {loading ? (
        <div className="flex justify-center items-center py-20">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-gray-900"></div>
        </div>
      ) : reviews.length === 0 ? (
        <div className="bg-white rounded-3xl p-12 text-center border border-gray-100 shadow-xs space-y-2">
          <span className="text-3xl">🛡️</span>
          <p className="text-sm font-semibold text-gray-700">No reported reviews pending moderation</p>
          <p className="text-xs text-gray-400">All customer ratings currently adhere to community guidelines.</p>
        </div>
      ) : (
        <div className="space-y-4">
          {reviews.map((r) => (
            <div key={r.id} className="bg-white p-5 rounded-2xl border border-gray-100 shadow-xs space-y-3">
              <div className="flex justify-between items-start">
                <div>
                  <span className="text-xs font-bold text-gray-900">{r.consumer_name} on {r.seller_farm}</span>
                  <div className="flex items-center space-x-1 mt-0.5">
                    {[...Array(r.overall_rating)].map((_, i) => (
                      <Star key={i} className="w-3.5 h-3.5 text-yellow-400 fill-yellow-400" />
                    ))}
                  </div>
                </div>
                <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                  r.is_hidden_by_admin ? 'bg-red-100 text-red-800' : 'bg-gray-100 text-gray-700'
                }`}>
                  {r.is_hidden_by_admin ? 'Hidden' : 'Visible'}
                </span>
              </div>

              <p className="text-xs text-gray-800 italic">"{r.comment}"</p>

              <div className="bg-red-50 p-2.5 rounded-xl border border-red-100 text-[11px] text-red-700">
                <strong>Flagged Reason:</strong> {r.report_reason || 'Flagged by seller'}
              </div>

              <div className="flex justify-end pt-2">
                <button
                  onClick={() => handleToggleVisibility(r.id, r.is_hidden_by_admin)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center space-x-1 ${
                    r.is_hidden_by_admin
                      ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                      : 'bg-red-600 text-white hover:bg-red-700'
                  }`}
                >
                  {r.is_hidden_by_admin ? (
                    <>
                      <Eye className="w-3.5 h-3.5" />
                      <span>Unhide Review</span>
                    </>
                  ) : (
                    <>
                      <EyeOff className="w-3.5 h-3.5" />
                      <span>Hide Review From Public</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
