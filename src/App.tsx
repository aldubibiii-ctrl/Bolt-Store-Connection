import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { AppProvider } from '@/contexts/AppContext';
import { AuthProvider } from '@/contexts/AuthContext';
import { CartProvider } from '@/contexts/CartContext';
import { SettingsProvider } from '@/contexts/SettingsContext';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import FloatingButtons from '@/components/FloatingButtons';
import HomePage from '@/pages/HomePage';
import ProductsPage from '@/pages/ProductsPage';
import ProductDetailPage from '@/pages/ProductDetailPage';
import CartPage from '@/pages/CartPage';
import CheckoutPage from '@/pages/CheckoutPage';
import AboutPage, { ContactPage } from '@/pages/AboutPage';
import MerchantAuthPage from '@/pages/MerchantAuthPage';
import AccountPage from '@/pages/AccountPage';
import RfqPage from '@/pages/RfqPage';
import CatalogPage from '@/pages/CatalogPage';
import SharedCatalogPage from '@/pages/SharedCatalogPage';
import PolicyPage from '@/pages/PolicyPage';
import AdminPage from '@/pages/admin/AdminPage';

function StoreLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col">
      <Header />
      <main className="flex-1">{children}</main>
      <Footer />
      <FloatingButtons />
    </div>
  );
}

export default function App() {
  return (
    <AppProvider>
      <SettingsProvider>
        <AuthProvider>
          <CartProvider>
            <BrowserRouter>
              <Routes>
                <Route path="/admin" element={<AdminPage />} />
                <Route path="*" element={
                  <StoreLayout>
                    <Routes>
                      <Route path="/" element={<HomePage />} />
                      <Route path="/products" element={<ProductsPage />} />
                      <Route path="/product/:slug" element={<ProductDetailPage />} />
                      <Route path="/cart" element={<CartPage />} />
                      <Route path="/checkout" element={<CheckoutPage />} />
                      <Route path="/about" element={<AboutPage />} />
                      <Route path="/contact" element={<ContactPage />} />
                      <Route path="/merchant" element={<MerchantAuthPage />} />
                      <Route path="/account" element={<AccountPage />} />
                      <Route path="/rfq" element={<RfqPage />} />
                      <Route path="/catalog" element={<CatalogPage />} />
                      <Route path="/catalog/s/:token" element={<SharedCatalogPage />} />
                      <Route path="/policy/sales" element={<PolicyPage kind="sales" />} />
                      <Route path="/policy/terms" element={<PolicyPage kind="terms" />} />
                      <Route path="/policy/privacy" element={<PolicyPage kind="privacy" />} />
                    </Routes>
                  </StoreLayout>
                } />
              </Routes>
            </BrowserRouter>
          </CartProvider>
        </AuthProvider>
      </SettingsProvider>
    </AppProvider>
  );
}
