import React, { useState } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { ArrowRight, ShoppingBag } from 'lucide-react';
import { AuthProvider } from './context/AuthContext';
import { CartProvider } from './context/CartContext';
import { Navbar } from './components/Navbar';
import { Footer } from './components/Footer';
import { AIAssistantWidget } from './components/AIAssistantWidget';
import { ProtectedRoute } from './components/ProtectedRoute';

// Public Pages
import { Home } from './pages/Home';
import { Products } from './pages/Products';
import { ProductDetail } from './pages/ProductDetail';
import { Farmers } from './pages/Farmers';
import { HowItWorks } from './pages/HowItWorks';
import { Cart } from './pages/Cart';
import { Checkout } from './pages/Checkout';

// Auth Pages
import { Login } from './pages/auth/Login';
import { Register } from './pages/auth/Register';
import { SellerRegister } from './pages/auth/SellerRegister';
import { AdminLogin } from './pages/auth/AdminLogin';

// Consumer Pages
import { ConsumerDashboard } from './pages/consumer/ConsumerDashboard';
import { ConsumerSubscriptions } from './pages/consumer/ConsumerSubscriptions';
import { ConsumerOrders } from './pages/consumer/ConsumerOrders';
import { ConsumerComplaints } from './pages/consumer/ConsumerComplaints';
import { OrderDetail } from './pages/consumer/OrderDetail';

// Seller / Farmer Pages
import { SellerDashboard } from './pages/seller/SellerDashboard';
import { SellerProducts } from './pages/seller/SellerProducts';
import { SellerOrders } from './pages/seller/SellerOrders';
import { SellerAIInsights } from './pages/seller/SellerAIInsights';

// Admin Pages
import { AdminDashboard } from './pages/admin/AdminDashboard';
import { AdminFarmers } from './pages/admin/AdminFarmers';
import { AdminProducts } from './pages/admin/AdminProducts';
import { AdminReviews } from './pages/admin/AdminReviews';
import { AdminComplaints } from './pages/admin/AdminComplaints';
import { AdminDeliveryPartners } from './pages/admin/AdminDeliveryPartners';
import { AdminOrders } from './pages/admin/AdminOrders';
import { useCart } from './context/CartContext';
import { useAuth } from './context/AuthContext';
import { CartDrawer } from './components/CartDrawer';

const FloatingCartBar = () => {
  const { itemCount, subtotal, isReady, canUseCart } = useCart();
  const { user, loading: authLoading } = useAuth();
  const location = useLocation();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const path = location.pathname;
  const shoppingPage = path === '/' || path === '/products' || path.startsWith('/products/') || path === '/farmers' || path === '/how-it-works';
  if (!isReady || !canUseCart || authLoading || itemCount === 0 || !shoppingPage) return null;
  return <>
    <aside className="fixed inset-x-0 bottom-0 z-[60] px-3 pb-3 sm:px-5 sm:pb-5">
      <div className="mx-auto flex max-w-4xl items-center justify-between gap-4 rounded-2xl bg-[#173b30] px-4 py-3 text-white shadow-2xl sm:px-5">
        <div className="flex min-w-0 items-center gap-3"><span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-white/10"><ShoppingBag size={19} /></span><span className="min-w-0"><strong className="block text-xs">{itemCount} {itemCount === 1 ? 'item' : 'items'} in your basket</strong><small className="block truncate text-[10px] text-emerald-100/75">Basket total Rs. {subtotal.toFixed(2)}</small></span></div>
        <button onClick={() => setDrawerOpen(true)} className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-[#e3c572] px-4 py-2.5 text-xs font-extrabold text-[#294133]">View cart<ArrowRight size={15} /></button>
      </div>
    </aside>
    {drawerOpen && <CartDrawer onClose={() => setDrawerOpen(false)} />}
  </>;
};

const ShopperCartRoute = () => {
  const { user, loading } = useAuth();
  if (loading) return null;
  if (!user) return <Navigate to="/login" replace />;
  if (user.role !== 'CONSUMER') {
    return <Navigate to={user.role === 'ADMIN' ? '/admin/dashboard' : '/seller/dashboard'} replace />;
  }
  return <Cart />;
};

function App() {
  return (
    <AuthProvider>
      <CartProvider>
        <Router>
          <div className="flex flex-col min-h-screen bg-gray-50 text-gray-900 font-sans antialiased">
            <Navbar />
            <main className="flex-1">
              <Routes>
                {/* Public Marketplace Routes */}
                <Route path="/" element={<Home />} />
                <Route path="/products" element={<Products />} />
                <Route path="/products/:id" element={<ProductDetail />} />
                <Route path="/farmers" element={<Farmers />} />
                <Route path="/how-it-works" element={<HowItWorks />} />
                <Route path="/cart" element={<ShopperCartRoute />} />
                <Route
                  path="/checkout"
                  element={
                    <ProtectedRoute allowedRoles={['CONSUMER']}>
                      <Checkout />
                    </ProtectedRoute>
                  }
                />

                {/* Authentication Routes */}
                <Route path="/login" element={<Login />} />
                <Route path="/register" element={<Register />} />
                <Route path="/seller-register" element={<SellerRegister />} />
                <Route path="/admin-login" element={<AdminLogin />} />

                {/* Consumer Portal */}
                <Route
                  path="/consumer/dashboard"
                  element={
                    <ProtectedRoute allowedRoles={['CONSUMER']}>
                      <ConsumerDashboard />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/consumer/subscriptions"
                  element={
                    <ProtectedRoute allowedRoles={['CONSUMER']}>
                      <ConsumerSubscriptions />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/consumer/orders"
                  element={
                    <ProtectedRoute allowedRoles={['CONSUMER']}>
                      <ConsumerOrders />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/consumer/complaints"
                  element={
                    <ProtectedRoute allowedRoles={['CONSUMER']}>
                      <ConsumerComplaints />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/consumer/orders/:id"
                  element={
                    <ProtectedRoute allowedRoles={['CONSUMER', 'SELLER', 'ADMIN']}>
                      <OrderDetail />
                    </ProtectedRoute>
                  }
                />

                {/* Farmer / Seller Portal */}
                <Route
                  path="/seller/dashboard"
                  element={
                    <ProtectedRoute allowedRoles={['SELLER']}>
                      <SellerDashboard />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/seller/products"
                  element={
                    <ProtectedRoute allowedRoles={['SELLER']}>
                      <SellerProducts />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/seller/orders"
                  element={
                    <ProtectedRoute allowedRoles={['SELLER']}>
                      <SellerOrders />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/seller/ai-insights"
                  element={
                    <ProtectedRoute allowedRoles={['SELLER']}>
                      <SellerAIInsights />
                    </ProtectedRoute>
                  }
                />

                {/* Admin Portal */}
                <Route
                  path="/admin/dashboard"
                  element={
                    <ProtectedRoute allowedRoles={['ADMIN']}>
                      <AdminDashboard />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/admin/orders"
                  element={
                    <ProtectedRoute allowedRoles={['ADMIN']}>
                      <AdminOrders />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/admin/farmers"
                  element={
                    <ProtectedRoute allowedRoles={['ADMIN']}>
                      <AdminFarmers />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/admin/products"
                  element={
                    <ProtectedRoute allowedRoles={['ADMIN']}>
                      <AdminProducts />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/admin/complaints"
                  element={
                    <ProtectedRoute allowedRoles={['ADMIN']}>
                      <AdminComplaints />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/admin/delivery-partners"
                  element={
                    <ProtectedRoute allowedRoles={['ADMIN']}>
                      <AdminDeliveryPartners />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/admin/reviews"
                  element={
                    <ProtectedRoute allowedRoles={['ADMIN']}>
                      <AdminReviews />
                    </ProtectedRoute>
                  }
                />

                {/* Fallback */}
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </main>
            <FloatingCartBar />
            <Footer />
            <AIAssistantWidget />
          </div>
        </Router>
      </CartProvider>
    </AuthProvider>
  );
}

export default App;
