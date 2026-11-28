import React, { useEffect, useState } from 'react';
import { ArrowLeft, Camera, CheckCircle, FileCheck2, ImagePlus, Plus, RefreshCw, ShieldCheck, ShieldX, UserRound } from 'lucide-react';
import { Link } from 'react-router-dom';
import api from '../../services/api';

const emptyForm = { name: '', phone: '', profilePhoto: null, proof: null, proofType: 'AADHAAR' };
const initials = (name) => String(name || 'DP').trim().split(/\s+/).map((part) => part[0]).join('').slice(0, 2).toUpperCase();
const proofTypes = [
  ['AADHAAR', 'Aadhaar card'],
  ['PASSPORT', 'Passport'],
  ['DRIVING_LICENSE', 'Driving license'],
  ['PAN', 'PAN card'],
];

export const AdminDeliveryPartners = () => {
  const [partners, setPartners] = useState([]);
  const [form, setForm] = useState(emptyForm);
  const [photoPreview, setPhotoPreview] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const loadPartners = async () => {
    setLoading(true);
    try {
      const response = await api.get('/admin/delivery-partners');
      setPartners(response.data || []);
      setError('');
    } catch (requestError) {
      setError(requestError.response?.data?.detail || 'Could not load delivery partners.');
    } finally { setLoading(false); }
  };
  useEffect(() => { loadPartners(); }, []);
  useEffect(() => () => { if (photoPreview) URL.revokeObjectURL(photoPreview); }, [photoPreview]);

  const selectPhoto = (file) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) { setError('Choose an image file for the profile photo.'); return; }
    setError('');
    setPhotoPreview(URL.createObjectURL(file));
    setForm((current) => ({ ...current, profilePhoto: file }));
  };

  const addPartner = async (event) => {
    event.preventDefault();
    const formElement = event.currentTarget;
    if (!form.profilePhoto) { setError('Take a profile photo or upload one before adding this rider.'); return; }
    if (!form.proof) { setError('A proof document is required before adding this rider.'); return; }
    setSaving(true);
    setError('');
    setNotice('');
    try {
      let photoUrl = '';
      if (form.profilePhoto) {
        const photoData = new FormData();
        photoData.append('file', form.profilePhoto);
        const photoResponse = await api.post('/products/upload-image', photoData, { headers: { 'Content-Type': 'multipart/form-data' } });
        photoUrl = photoResponse.data.image_url;
      }
      const data = new FormData();
      data.append('name', form.name);
      data.append('phone', form.phone);
      data.append('profile_image_url', photoUrl);
      data.append('verification_document_type', form.proofType);
      data.append('verification_document', form.proof);
      const response = await api.post('/admin/delivery-partners', data, { headers: { 'Content-Type': 'multipart/form-data' } });
      setNotice(response.data.message || 'Delivery partner added for verification.');
      setForm(emptyForm);
      setPhotoPreview('');
      formElement.reset();
      await loadPartners();
    } catch (requestError) {
      setError(requestError.response?.data?.detail || 'Could not add this delivery partner.');
    } finally { setSaving(false); }
  };

  const updatePartner = async (partner, patch) => {
    setError('');
    setNotice('');
    try {
      const response = await api.put('/admin/delivery-partners/' + partner.id, {
        name: partner.name,
        phone: partner.phone,
        profile_image_url: partner.profile_image_url || '',
        is_active: patch.is_active ?? partner.is_active,
        verification_status: patch.verification_status ?? partner.verification_status,
      });
      setNotice(response.data.message || 'Delivery partner updated.');
      await loadPartners();
    } catch (requestError) {
      setError(requestError.response?.data?.detail || 'Could not update this delivery partner.');
    }
  };

  const viewProof = async (partner) => {
    const previewTab = window.open('about:blank', '_blank');
    try {
      const response = await api.get('/admin/delivery-partners/' + partner.id + '/verification-document', { responseType: 'blob' });
      const url = URL.createObjectURL(response.data);
      if (previewTab) previewTab.location.href = url;
      else window.location.href = url;
      window.setTimeout(() => URL.revokeObjectURL(url), 60000);
    } catch (requestError) {
      if (previewTab) previewTab.close();
      setError(requestError.response?.data?.detail || 'Could not open the submitted proof.');
    }
  };

  return <main className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
    <Link to="/admin/dashboard" className="inline-flex items-center gap-2 text-xs font-semibold text-gray-500 hover:text-gray-900"><ArrowLeft size={14} />Back to Admin Dashboard</Link>
    <header className="flex flex-wrap items-end justify-between gap-3">
      <div><span className="text-[10px] font-bold uppercase tracking-[.18em] text-emerald-700">Order fulfillment</span><h1 className="mt-1 text-3xl font-extrabold text-gray-900">Delivery partner roster</h1><p className="mt-2 max-w-2xl text-sm text-gray-500">Collect a rider photo and identity proof. Admin verification is required before a rider can receive customer orders.</p></div>
      <button onClick={loadPartners} disabled={loading} className="inline-flex items-center gap-2 rounded-lg border bg-white px-3 py-2 text-xs font-bold text-gray-600 disabled:opacity-50"><RefreshCw size={14} />Refresh</button>
    </header>
    {error && <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</div>}
    {notice && <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">{notice}</div>}

    <section className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm sm:p-6">
      <h2 className="flex items-center gap-2 font-bold text-gray-900"><Plus size={17} className="text-emerald-700" />Add a delivery partner</h2>
      <form onSubmit={addPartner} className="mt-4 grid gap-4 sm:grid-cols-2">
        <label className="text-xs font-semibold text-gray-600">Full name<input required minLength={2} maxLength={150} value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2.5 text-sm font-normal text-gray-900" placeholder="Partner name" /></label>
        <label className="text-xs font-semibold text-gray-600">Phone number<input required value={form.phone} onChange={(event) => setForm({ ...form, phone: event.target.value })} className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2.5 text-sm font-normal text-gray-900" placeholder="+91 98765 43210" /></label>
        <div className="sm:col-span-2"><span className="block text-xs font-semibold text-gray-600">Profile photo (required)</span><div className="mt-2 flex flex-wrap items-center gap-3"><div className="grid h-16 w-16 place-items-center overflow-hidden rounded-full bg-[#e9eee3] text-[#35543d]">{photoPreview ? <img src={photoPreview} alt="Rider profile preview" className="h-full w-full object-cover" /> : <UserRound size={24} />}</div><label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-gray-200 px-3 py-2 text-xs font-bold text-gray-700"><Camera size={14} />Take a photo<input type="file" accept="image/jpeg,image/png,image/webp" capture="user" className="sr-only" onChange={(event) => selectPhoto(event.target.files?.[0])} /></label><label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-gray-200 px-3 py-2 text-xs font-bold text-gray-700"><ImagePlus size={14} />Upload a photo<input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(event) => selectPhoto(event.target.files?.[0])} /></label><small className="text-[10px] text-gray-400">Photo is shown to customers with their delivery details.</small></div></div>
        <label className="text-xs font-semibold text-gray-600">Identity proof type<select value={form.proofType} onChange={(event) => setForm({ ...form, proofType: event.target.value })} className="mt-1 w-full rounded-lg border border-gray-200 bg-white px-3 py-2.5 text-sm font-normal">{proofTypes.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
        <label className="text-xs font-semibold text-gray-600">Proof document (required)<input required type="file" accept="application/pdf,image/jpeg,image/png,image/webp" onChange={(event) => setForm({ ...form, proof: event.target.files?.[0] || null })} className="mt-1 w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs font-normal" /><small className="mt-1 block font-normal text-gray-400">PDF or image, up to 10 MB. Stored privately for admin review.</small></label>
        <div className="sm:col-span-2"><button disabled={saving} className="inline-flex items-center gap-2 rounded-lg bg-emerald-700 px-4 py-2.5 text-xs font-bold text-white disabled:opacity-50">{saving ? 'Submitting for review...' : 'Submit rider for verification'}<CheckCircle size={14} /></button></div>
      </form>
    </section>

    <section className="space-y-3">
      <div className="flex items-center gap-2"><UserRound size={16} className="text-emerald-700" /><h2 className="font-bold text-gray-900">Riders and verification</h2><span className="rounded-full bg-gray-100 px-2 py-0.5 text-[10px] text-gray-600">{partners.length}</span></div>
      {loading ? <div className="rounded-2xl border bg-white py-14 text-center text-sm text-gray-500">Loading delivery partners...</div> :
        !partners.length ? <div className="rounded-2xl border bg-white p-8 text-center text-sm text-gray-500">No riders have been submitted yet.</div> :
        <div className="grid gap-3 md:grid-cols-2">{partners.map((partner) => <article key={partner.id} className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm">
          <div className="flex items-center gap-4"><div className="grid h-14 w-14 shrink-0 place-items-center overflow-hidden rounded-full bg-[#e9eee3] text-base font-bold text-[#35543d]">{partner.profile_image_url ? <img src={partner.profile_image_url} alt={partner.name} className="h-full w-full object-cover" onError={(event) => { event.currentTarget.style.display = 'none'; }} /> : initials(partner.name)}</div><div className="min-w-0 flex-1"><strong className="block truncate text-sm text-gray-900">{partner.name}</strong><span className="block text-xs text-gray-500">{partner.phone}</span><span className="mt-1 block text-[10px] text-gray-400">{partner.active_order_count} active deliveries | Added {partner.created_at ? new Date(partner.created_at).toLocaleDateString() : 'recently'}</span></div><span className={'rounded-full px-2.5 py-1 text-[9px] font-bold ' + (partner.verification_status === 'VERIFIED' ? 'bg-emerald-100 text-emerald-800' : partner.verification_status === 'REJECTED' ? 'bg-red-100 text-red-700' : 'bg-amber-100 text-amber-800')}>{partner.verification_status || 'PENDING'}</span></div>
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-gray-100 pt-3"><div className="flex flex-wrap gap-2"><button onClick={() => viewProof(partner)} disabled={!partner.has_verification_document} className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 px-2.5 py-2 text-[10px] font-bold text-gray-700 disabled:opacity-40"><FileCheck2 size={13} />{partner.verification_document_type || 'Proof'}{partner.verification_document_name ? ' - ' + partner.verification_document_name : ''}</button>{partner.verification_status !== 'VERIFIED' && partner.has_verification_document && <button onClick={() => updatePartner(partner, { verification_status: 'VERIFIED', is_active: true })} className="inline-flex items-center gap-1 rounded-lg bg-emerald-700 px-2.5 py-2 text-[10px] font-bold text-white"><ShieldCheck size={13} />Verify and activate</button>}{partner.verification_status !== 'REJECTED' && <button onClick={() => updatePartner(partner, { verification_status: 'REJECTED', is_active: false })} className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2.5 py-2 text-[10px] font-bold text-red-700"><ShieldX size={13} />Reject</button>}</div>{partner.verification_status === 'VERIFIED' && <button onClick={() => updatePartner(partner, { is_active: !partner.is_active })} className={'rounded-lg px-3 py-2 text-[10px] font-bold ' + (partner.is_active ? 'border border-gray-200 text-gray-600' : 'bg-[#244938] text-white')}>{partner.is_active ? 'Deactivate' : 'Activate'}</button>}</div>
        </article>)}</div>}
    </section>
  </main>;
};
