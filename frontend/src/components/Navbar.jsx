import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bell, BarChart3, Heart, LogOut, MapPin, Menu, Package, Plus, ShoppingBasket, Sparkles, Sprout, User, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';

const formatAlertTime = (value) => {
  if (!value) return '';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '' : date.toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' });
};

const Notifications = ({ notifications, open, onToggle, onRead }) => {
  const unread = notifications.filter((item) => !item.is_read).length;
  return <div className="relative">
    <button onClick={onToggle} className="relative rounded-full p-2 text-gray-600 hover:bg-gray-50 hover:text-emerald-700" aria-label="Notifications" aria-expanded={open}><Bell className="h-5 w-5" />{unread > 0 && <span className="absolute right-0 top-0 grid h-4 min-w-4 place-items-center rounded-full bg-[#bd6f4d] px-1 text-[9px] font-bold text-white">{unread}</span>}</button>
    {open && <div className="absolute right-0 top-12 z-50 w-80 max-w-[calc(100vw-2rem)] overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-2xl">
      <div className="flex items-center justify-between bg-[#f4f5ee] px-4 py-3"><strong className="text-xs text-[#294536]">Farm alerts</strong><span className="text-[10px] text-gray-400">{unread} unread</span></div>
      <div className="max-h-80 overflow-auto">{notifications.length ? notifications.slice(0, 8).map((notice) => <Link key={notice.id} to={notice.link_url || '#'} onClick={() => onRead(notice)} className={'block border-t border-gray-100 px-4 py-3 no-underline ' + (notice.is_read ? 'bg-white' : 'bg-[#fbfaf4]')}><span className="flex justify-between gap-3 text-[11px] font-bold text-[#395341]"><span>{notice.title}</span>{!notice.is_read && <span className="text-[#b96e4e]">NEW</span>}</span><span className="mt-1 block text-[10px] leading-4 text-gray-500">{notice.message}</span>{formatAlertTime(notice.created_at) && <time dateTime={notice.created_at} className="mt-1.5 block text-[9px] text-gray-400">{formatAlertTime(notice.created_at)}</time>}</Link>) : <p className="p-5 text-xs text-gray-500">No new farm alerts.</p>}</div>
    </div>}
  </div>;
};

export const Navbar = () => {
  const { user, logout, isSeller, isAdmin } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);

  const dashboardLink = isAdmin ? '/admin/dashboard' : isSeller ? '/seller/dashboard' : '/consumer/dashboard';
  const refreshNotifications = async () => {
    try { const result = await api.get('/notifications/'); setNotifications(result.data || []); }
    catch { setNotifications([]); }
  };
  useEffect(() => {
    if (!user) { setNotifications([]); return undefined; }
    refreshNotifications();
    const poll = window.setInterval(refreshNotifications, 30000);
    return () => window.clearInterval(poll);
  }, [user?.id]);
  const markRead = async (notice) => {
    if (!notice.is_read) {
      try { await api.put('/notifications/' + notice.id + '/read'); } catch {}
      setNotifications((current) => current.map((item) => item.id === notice.id ? { ...item, is_read: true } : item));
    }
    setNotificationsOpen(false);
    setMobileMenuOpen(false);
  };
  const toggleNotices = () => {
    const next = !notificationsOpen;
    setNotificationsOpen(next);
    if (next) refreshNotifications();
  };

  const menuItems = isSeller ? [
    { label: 'Profile', to: '/seller/dashboard', icon: User },
    { label: 'Order history', to: '/seller/orders', icon: Package },
    { label: 'Add harvest', to: '/seller/products?add=1', icon: Plus },
    { label: 'Market insights', to: '/seller/ai-insights', icon: BarChart3 },
  ] : isAdmin ? [
    { label: 'Profile', to: '/admin/dashboard', icon: User },
    { label: 'Order management', to: '/admin/orders', icon: Package },
  ] : [
    { label: 'Profile', to: '/consumer/dashboard', icon: User },
    { label: 'Order history', to: '/consumer/orders', icon: Package },
    { label: 'Recurring baskets', to: '/consumer/subscriptions', icon: ShoppingBasket },
    { label: 'Favourites', to: '/consumer/dashboard#consumer-favorites', icon: Heart },
  ];
  const closeProfile = () => setProfileOpen(false);

  return <>
    <nav className="sticky top-0 z-50 border-b border-gray-100 bg-white shadow-sm">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8"><div className="flex h-16 items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2">
          {user && <button onClick={() => setProfileOpen(true)} aria-label="Open profile menu" aria-expanded={profileOpen} className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-gray-200 text-emerald-700 hover:bg-emerald-50"><User size={18} /></button>}
          <Link to="/" className="flex items-center gap-2 no-underline"><Sprout size={23} className="text-emerald-700" /><span className="text-xl font-bold tracking-tight text-gray-900">Farm<span className="text-emerald-600">2</span>Home</span></Link>
          <span className="hidden md:inline-flex items-center rounded border border-emerald-100 bg-emerald-50 px-2 py-0.5 text-[10px] font-medium text-emerald-700">Direct from farmers</span>
        </div>
        <div className="hidden items-center gap-6 text-sm font-medium text-gray-700 md:flex"><Link to="/products" className="hover:text-emerald-700">Browse produce</Link><Link to="/farmers" className="flex items-center gap-1 hover:text-emerald-700"><MapPin size={15} className="text-emerald-600" />Find farmers</Link><Link to="/how-it-works" className="hover:text-emerald-700">How it works</Link></div>
        <div className="hidden items-center gap-3 md:flex">
          {user ? <Notifications notifications={notifications} open={notificationsOpen} onToggle={toggleNotices} onRead={markRead} /> : <><Link to="/login" className="px-3 py-2 text-xs font-medium text-gray-700 no-underline">Log in</Link><Link to="/seller-register" className="flex items-center gap-1 rounded-lg bg-emerald-700 px-3 py-2 text-xs font-medium text-white no-underline"><Sparkles size={13} />Sell harvest</Link></>}
        </div>
        <div className="flex items-center gap-2 md:hidden">{user && <Notifications notifications={notifications} open={notificationsOpen} onToggle={toggleNotices} onRead={markRead} />}<button onClick={() => setMobileMenuOpen((value) => !value)} aria-label={mobileMenuOpen ? 'Close navigation' : 'Open navigation'} className="p-2 text-gray-600">{mobileMenuOpen ? <X size={21} /> : <Menu size={21} />}</button></div>
      </div></div>
      {mobileMenuOpen && <div className="space-y-2 border-t border-gray-100 bg-white px-4 py-3 md:hidden"><Link to="/products" onClick={() => setMobileMenuOpen(false)} className="block py-2 text-sm text-gray-700 no-underline">Browse produce</Link><Link to="/farmers" onClick={() => setMobileMenuOpen(false)} className="block py-2 text-sm text-gray-700 no-underline">Find nearby farmers</Link><Link to="/how-it-works" onClick={() => setMobileMenuOpen(false)} className="block py-2 text-sm text-gray-700 no-underline">How it works</Link>{!user && <><Link to="/login" onClick={() => setMobileMenuOpen(false)} className="block py-2 text-sm text-gray-700 no-underline">Log in</Link><Link to="/seller-register" onClick={() => setMobileMenuOpen(false)} className="block py-2 text-sm text-emerald-700 no-underline">Register as a farmer</Link></>}</div>}
    </nav>
    {profileOpen && user && <><button aria-label="Close profile menu" onClick={closeProfile} className="fixed inset-0 z-[90] bg-slate-950/40" /><aside className="fixed inset-y-0 left-0 z-[91] flex w-[min(21rem,88vw)] flex-col bg-white shadow-2xl"><header className="flex items-start gap-3 border-b border-gray-100 bg-[#f5f6ef] p-5"><span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-[#244938] text-white"><User size={20} /></span><span className="min-w-0 flex-1"><strong className="block truncate text-sm text-[#294536]">{user.full_name || user.email}</strong><small className="mt-1 block text-[10px] capitalize text-gray-500">{String(user.role || '').toLowerCase()}</small></span><button onClick={closeProfile} aria-label="Close profile menu" className="rounded-lg p-1.5 text-gray-500 hover:bg-white"><X size={18} /></button></header><nav className="flex-1 space-y-1 overflow-y-auto p-3">{menuItems.map((item) => { const Icon = item.icon; return <Link key={item.label} to={item.to} onClick={closeProfile} className="flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium text-gray-700 no-underline hover:bg-[#f2f5ed] hover:text-emerald-800"><Icon size={17} className="text-[#718768]" />{item.label}</Link>; })}</nav><footer className="border-t border-gray-100 p-3"><button onClick={() => { closeProfile(); logout(); }} className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-sm font-semibold text-red-600 hover:bg-red-50"><LogOut size={17} />Log out</button></footer></aside></>}
  </>;
};
