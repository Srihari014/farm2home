import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Plus, Edit2, Trash2, Sparkles, Upload, Check,
  AlertCircle, RefreshCw, X
} from 'lucide-react';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';

export const SellerProducts = () => {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);

  // Modal State
  const [showAddModal, setShowAddModal] = useState(() => searchParams.get('add') === '1');
  const [submitting, setSubmitting] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [visionGrading, setVisionGrading] = useState(false);
  const [visionResult, setVisionResult] = useState(null);

  // Restock modal
  const [restockProduct, setRestockProduct] = useState(null);
  const [restockQty, setRestockQty] = useState(50);
  const [restockReason, setRestockReason] = useState('Fresh morning harvest batch');

  const [formData, setFormData] = useState({
    name: '',
    category_id: 1,
    description: '',
    unit: 'kg',
    price_per_unit: 30.0,
    min_order_quantity: 1.0,
    stock_quantity: 100.0,
    harvest_date: new Date().toISOString().split('T')[0],
    shelf_life_days: 6,
    quality_grade: 'A',
    image_urls: []
  });

  useEffect(() => {
    fetchProductsAndCategories();
  }, []);

  const closeAddModal = () => {
    setShowAddModal(false);
    if (searchParams.has('add')) {
      const next = new URLSearchParams(searchParams);
      next.delete('add');
      setSearchParams(next, { replace: true });
    }
  };

  const fetchProductsAndCategories = async () => {
    setLoading(true);
    try {
      const [prodRes, catRes] = await Promise.all([
        api.get(`/products/?seller_id=${user?.seller_profile_id}&available_only=false`),
        api.get('/categories/')
      ]);
      setProducts(prodRes.data.items || []);
      setCategories(catRes.data || []);
      if (catRes.data && catRes.data.length > 0) {
        setFormData((prev) => ({ ...prev, category_id: catRes.data[0].id }));
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const handleImageUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    setUploadingImage(true);
    setVisionResult(null);
    const data = new FormData();
    data.append('file', file);

    try {
      const res = await api.post('/products/upload-image', data, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      const url = res.data.image_url;
      setFormData((prev) => ({ ...prev, image_urls: [url] }));

      // Automatically run AI Computer Vision quality inspection on uploaded photo
      setVisionGrading(true);
      const gradeRes = await api.post('/ai/quality-grade', data, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      setVisionResult(gradeRes.data);
      if (gradeRes.data.grade) {
        const parsedGrade = gradeRes.data.grade.includes('Grade B') ? 'B' : (gradeRes.data.grade.includes('Grade C') ? 'C' : 'A');
        setFormData((prev) => ({ ...prev, quality_grade: parsedGrade }));
      }
    } catch (err) {
      alert('Upload failed: ' + (err.response?.data?.detail || err.message));
    } finally {
      setUploadingImage(false);
      setVisionGrading(false);
    }
  };

  const handleCreateProduct = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await api.post('/products/', formData);
      alert('Harvest listing created successfully!');
      closeAddModal();
      setFormData({
        name: '',
        category_id: categories[0]?.id || 1,
        description: '',
        unit: 'kg',
        price_per_unit: 30.0,
        min_order_quantity: 1.0,
        stock_quantity: 100.0,
        harvest_date: new Date().toISOString().split('T')[0],
        shelf_life_days: 6,
        quality_grade: 'A',
        image_urls: []
      });
      setVisionResult(null);
      fetchProductsAndCategories();
    } catch (err) {
      alert('Error creating listing: ' + (err.response?.data?.detail || err.message));
    } finally {
      setSubmitting(false);
    }
  };

  const handleRestockSubmit = async (e) => {
    e.preventDefault();
    if (!restockProduct) return;
    try {
      await api.post(`/products/${restockProduct.id}/stock`, {
        quantity_change: parseFloat(restockQty),
        reason: restockReason
      });
      alert('Stock ledger updated.');
      setRestockProduct(null);
      fetchProductsAndCategories();
    } catch (err) {
      alert('Stock update failed: ' + (err.response?.data?.detail || err.message));
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Are you sure you want to delete this produce listing?')) return;
    try {
      await api.delete(`/products/${id}`);
      fetchProductsAndCategories();
    } catch (err) {
      alert('Delete failed: ' + (err.response?.data?.detail || err.message));
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-gray-900">
            Agricultural Produce & Inventory
          </h1>
          <p className="text-xs sm:text-sm text-gray-500 mt-1">
            Manage harvested crop listings, monitor stock quantities, and adjust prices.
          </p>
        </div>
        <button
          onClick={() => setShowAddModal(true)}
          className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-md transition-all flex items-center space-x-2 shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>Add Crop Listing</span>
        </button>
      </div>

      {/* Produce List Table */}
      <div className="bg-white rounded-3xl border border-gray-100 shadow-xs overflow-hidden">
        {loading ? (
          <div className="flex justify-center items-center py-20">
            <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-emerald-600"></div>
          </div>
        ) : products.length === 0 ? (
          <div className="p-12 text-center space-y-3">
            <span className="text-4xl">🌱</span>
            <p className="text-base font-bold text-gray-800">No crop listings found</p>
            <p className="text-xs text-gray-400">Click "Add Crop Listing" to publish your harvested produce.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-gray-50 text-gray-400 font-bold uppercase text-[11px] border-b border-gray-100">
                <tr>
                  <th className="py-3.5 px-4">Produce</th>
                  <th className="py-3.5 px-4">Category</th>
                  <th className="py-3.5 px-4">Price / Unit</th>
                  <th className="py-3.5 px-4">Stock Available</th>
                  <th className="py-3.5 px-4">Harvest Date</th>
                  <th className="py-3.5 px-4">Grade</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 text-gray-700 font-medium">
                {products.map((p) => (
                  <tr key={p.id} className="hover:bg-gray-50/50 transition-colors">
                    <td className="py-3 px-4 font-bold text-gray-900 flex items-center space-x-3">
                      <img
                        src={p.primary_image}
                        alt={p.name}
                        className="w-10 h-10 rounded-lg object-cover border border-gray-100 shrink-0"
                      />
                      <span>{p.name}</span>
                    </td>
                    <td className="py-3 px-4 text-emerald-800">{p.category_name}</td>
                    <td className="py-3 px-4 font-extrabold text-gray-900">₹{p.price_per_unit} / {p.unit}</td>
                    <td className="py-3 px-4 font-bold">
                      <span className={p.stock_quantity <= 15 ? 'text-amber-600' : 'text-gray-900'}>
                        {p.stock_quantity} {p.unit}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-gray-500">{p.harvest_date || 'N/A'}</td>
                    <td className="py-3 px-4">
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800">
                        Grade {p.quality_grade || 'A'}
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        p.is_available && p.stock_quantity > 0
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          : 'bg-gray-100 text-gray-500'
                      }`}>
                        {p.is_available && p.stock_quantity > 0 ? 'Active' : 'Out of Stock'}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right space-x-2">
                      <button
                        onClick={() => {
                          setRestockProduct(p);
                          setRestockQty(50);
                        }}
                        className="px-2.5 py-1 text-[11px] font-bold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 rounded-lg border border-emerald-200"
                        title="Update Stock"
                      >
                        Adjust Stock
                      </button>
                      <button
                        onClick={() => handleDelete(p.id)}
                        className="p-1.5 text-gray-400 hover:text-red-600 rounded-lg"
                        title="Delete listing"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add Produce Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl max-w-2xl w-full p-6 sm:p-8 space-y-6 shadow-2xl my-8">
            <div className="flex justify-between items-center pb-3 border-b border-gray-100">
              <h2 className="text-xl font-bold text-gray-900 flex items-center space-x-2">
                <Plus className="w-5 h-5 text-emerald-600" />
                <span>List New Agricultural Produce</span>
              </h2>
              <button onClick={closeAddModal} className="text-gray-400 hover:text-gray-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateProduct} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label className="text-xs font-bold text-gray-700 block mb-1">Produce Name</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Fresh Desi Tomatoes"
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    className="w-full text-xs p-3 bg-gray-50 border border-gray-200 rounded-xl"
                  />
                </div>

                <div>
                  <label className="text-xs font-bold text-gray-700 block mb-1">Category</label>
                  <select
                    value={formData.category_id}
                    onChange={(e) => setFormData({ ...formData, category_id: parseInt(e.target.value) })}
                    className="w-full text-xs p-3 bg-gray-50 border border-gray-200 rounded-xl"
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-xs font-bold text-gray-700 block mb-1">Measurement Unit</label>
                  <select
                    value={formData.unit}
                    onChange={(e) => setFormData({ ...formData, unit: e.target.value })}
                    className="w-full text-xs p-3 bg-gray-50 border border-gray-200 rounded-xl"
                  >
                    <option value="kg">Kilogram (kg)</option>
                    <option value="gram">Gram (g)</option>
                    <option value="litre">Litre (L)</option>
                    <option value="bunch">Bunch</option>
                    <option value="piece">Piece</option>
                  </select>
                </div>

                <div>
                  <label className="text-xs font-bold text-gray-700 block mb-1">Price per Unit (₹ INR)</label>
                  <input
                    type="number"
                    step="0.5"
                    required
                    value={formData.price_per_unit}
                    onChange={(e) => setFormData({ ...formData, price_per_unit: parseFloat(e.target.value) })}
                    className="w-full text-xs p-3 bg-gray-50 border border-gray-200 rounded-xl font-bold"
                  />
                </div>

                <div>
                  <label className="text-xs font-bold text-gray-700 block mb-1">Available Stock ({formData.unit})</label>
                  <input
                    type="number"
                    step="0.5"
                    required
                    value={formData.stock_quantity}
                    onChange={(e) => setFormData({ ...formData, stock_quantity: parseFloat(e.target.value) })}
                    className="w-full text-xs p-3 bg-gray-50 border border-gray-200 rounded-xl font-bold"
                  />
                </div>

                <div>
                  <label className="text-xs font-bold text-gray-700 block mb-1">Harvest Date</label>
                  <input
                    type="date"
                    required
                    value={formData.harvest_date}
                    onChange={(e) => setFormData({ ...formData, harvest_date: e.target.value })}
                    className="w-full text-xs p-3 bg-gray-50 border border-gray-200 rounded-xl"
                  />
                </div>

                <div>
                  <label className="text-xs font-bold text-gray-700 block mb-1">Shelf Life (Days)</label>
                  <input
                    type="number"
                    required
                    value={formData.shelf_life_days}
                    onChange={(e) => setFormData({ ...formData, shelf_life_days: parseInt(e.target.value) })}
                    className="w-full text-xs p-3 bg-gray-50 border border-gray-200 rounded-xl"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="text-xs font-bold text-gray-700 block mb-1">Description</label>
                  <textarea
                    rows={2}
                    placeholder="Specify aroma, taste, cultivation notes..."
                    value={formData.description}
                    onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                    className="w-full text-xs p-3 bg-gray-50 border border-gray-200 rounded-xl"
                  />
                </div>
              </div>

              {/* Photo Upload & AI Quality Grading */}
              <div className="p-4 bg-gray-50 rounded-2xl border border-gray-200 space-y-3">
                <div className="flex justify-between items-center">
                  <span className="text-xs font-bold text-gray-700 uppercase flex items-center space-x-1">
                    <Upload className="w-3.5 h-3.5" />
                    <span>Upload Produce Photograph</span>
                  </span>
                  {uploadingImage && <span className="text-xs text-emerald-600 animate-pulse">Uploading photo...</span>}
                </div>

                <input
                  type="file"
                  accept="image/*"
                  onChange={handleImageUpload}
                  className="text-xs text-gray-600 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-emerald-600 file:text-white hover:file:bg-emerald-700"
                />

                {/* AI Computer Vision Grading Card */}
                {visionGrading && (
                  <div className="p-3 bg-emerald-50 text-emerald-800 text-xs rounded-xl flex items-center space-x-2">
                    <Sparkles className="w-4 h-4 text-emerald-600 animate-spin" />
                    <span>OpenCV inspecting color uniformity, surface blemishes, and freshness...</span>
                  </div>
                )}

                {visionResult && (
                  <div className="p-3.5 bg-white border border-emerald-200 rounded-xl space-y-1.5 text-xs shadow-2xs">
                    <div className="flex justify-between items-center font-bold text-emerald-800">
                      <span className="flex items-center space-x-1">
                        <Sparkles className="w-3.5 h-3.5 text-yellow-500" />
                        <span>AI Vision Result: {visionResult.grade}</span>
                      </span>
                      <span className="text-[11px] text-gray-500">
                        Confidence: {Math.round(visionResult.confidence_score * 100)}%
                      </span>
                    </div>
                    <div className="grid grid-cols-3 gap-2 text-[11px] text-gray-600 pt-1">
                      <div>Freshness: <strong>{visionResult.freshness_index}%</strong></div>
                      <div>Uniformity: <strong>{visionResult.color_uniformity_score}%</strong></div>
                      <div>Defect Ratio: <strong>{Math.round(visionResult.surface_defect_ratio * 100)}%</strong></div>
                    </div>
                  </div>
                )}
              </div>

              <div className="flex justify-end space-x-3 pt-2">
                <button
                  type="button"
                  onClick={closeAddModal}
                  className="px-4 py-2 text-xs font-semibold text-gray-600 hover:text-gray-900"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-6 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold shadow-md"
                >
                  {submitting ? 'Listing...' : 'Publish Produce Listing'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Restock Modal */}
      {restockProduct && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 space-y-4 shadow-2xl">
            <h3 className="text-base font-bold text-gray-900">
              Adjust Stock for: {restockProduct.name}
            </h3>
            <p className="text-xs text-gray-500">
              Current balance: <strong>{restockProduct.stock_quantity} {restockProduct.unit}</strong>
            </p>

            <form onSubmit={handleRestockSubmit} className="space-y-3">
              <div>
                <label className="text-xs font-bold text-gray-700 block mb-1">
                  Quantity to Add (Use negative to deduct)
                </label>
                <input
                  type="number"
                  step="0.5"
                  required
                  value={restockQty}
                  onChange={(e) => setRestockQty(e.target.value)}
                  className="w-full text-xs p-3 bg-gray-50 border border-gray-200 rounded-xl font-bold"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-gray-700 block mb-1">
                  Audit Reason / Harvest Batch
                </label>
                <input
                  type="text"
                  required
                  value={restockReason}
                  onChange={(e) => setRestockReason(e.target.value)}
                  className="w-full text-xs p-3 bg-gray-50 border border-gray-200 rounded-xl"
                />
              </div>

              <div className="flex justify-end space-x-2 pt-2">
                <button
                  type="button"
                  onClick={() => setRestockProduct(null)}
                  className="px-3 py-1.5 text-xs text-gray-500"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-emerald-600 text-white rounded-xl text-xs font-bold"
                >
                  Update Inventory Ledger
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
