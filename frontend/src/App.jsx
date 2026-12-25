
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { CartProvider } from "./context/CartContext.jsx";
import { WishlistProvider } from "./context/WishlistContext.jsx";
import MainLayout from "./layouts/MainLayout.jsx";
import { AuthProvider } from "./context/AuthContext.jsx";
import ProtectedRoute from "./components/ProtectedRoute.jsx";
import RoleRoute from "./components/RoleRoute.jsx";
import { ShoppingActionProvider } from "./context/ShoppingActionContext.jsx";

// Customer pages
import Home from "./pages/customer/Home.jsx";
import Products from "./pages/customer/Products.jsx";
import ProductDetails from "./pages/customer/ProductDetails.jsx";
import Cart from "./pages/customer/Cart.jsx";
import Checkout from "./pages/customer/Checkout.jsx";
import Orders from "./pages/customer/Orders.jsx";
import OrderDetails from "./pages/customer/OrderDetails.jsx";
import Profile from "./pages/customer/Profile.jsx";
import Wishlist from "./pages/customer/Wishlist.jsx";
import NotFound from "./pages/customer/NotFound.jsx";

// Authentication pages
import Login from "./pages/admin/auth/Login.jsx";
import Register from "./pages/admin/auth/Register.jsx";
import ForgotPassword from "./pages/admin/auth/ForgotPassword.jsx";
import ResetPassword from "./pages/admin/auth/ResetPassword.jsx";

// Seller pages
import SellerRegister from "./pages/seller/SellerRegister.jsx";
import SellerDashboard from "./pages/seller/SellerDashboard.jsx";
import MyProducts from "./pages/seller/MyProducts.jsx";
import AddProduct from "./pages/seller/AddProduct.jsx";
import EditProduct from "./pages/seller/EditProduct.jsx";
import SellerOrders from "./pages/seller/SellerOrders.jsx";
import SellerProfile from "./pages/seller/SellerProfile.jsx";
import SellerLayout from "./layouts/SellerLayout.jsx";
import AdminLayout from "./layouts/AdminLayout.jsx";

// Admin pages
import AdminLogin from "./pages/admin/AdminLogin.jsx";
import AdminDashboard from "./pages/admin/AdminDashboard.jsx";
import Users from "./pages/admin/Users.jsx";
import Sellers from "./pages/admin/Sellers.jsx";
import AdminProducts from "./pages/admin/Products.jsx";
import AdminOrders from "./pages/admin/Orders.jsx";
import Categories from "./pages/admin/Categories.jsx";
import AdminReviews from "./pages/admin/Reviews.jsx";
import AdminPayments from "./pages/admin/Payments.jsx";
import GsapRoute from "./components/GsapRoute.jsx";

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <ShoppingActionProvider>
          <WishlistProvider>
            <CartProvider>
        <Routes>
          <Route element={<MainLayout />}>
            <Route path="/" element={<Home />} />
            <Route path="/products" element={<Products />} />
            <Route path="/products/:id" element={<ProductDetails />} />
            <Route element={<ProtectedRoute />}>
              <Route element={<RoleRoute allowedRoles={["customer"]} />}>
                <Route path="/cart" element={<Cart />} />
                <Route path="/checkout" element={<Checkout />} />
                <Route path="/orders" element={<Orders />} />
                <Route path="/orders/:id" element={<OrderDetails />} />
                <Route path="/profile" element={<Profile />} />
                <Route path="/wishlist" element={<Wishlist />} />
              </Route>
            </Route>
          </Route>

          {/* Public authentication routes */}
          <Route path="/login" element={<GsapRoute><Login /></GsapRoute>} />
          <Route path="/register" element={<GsapRoute><Register /></GsapRoute>} />
          <Route path="/forgot-password" element={<GsapRoute><ForgotPassword /></GsapRoute>} />
          <Route path="/reset-password/:token" element={<GsapRoute><ResetPassword /></GsapRoute>} />

        {/* Seller routes */}
<Route element={<RoleRoute allowedRoles={["seller"]} />}>
  <Route element={<SellerLayout />}>
    <Route path="/seller/dashboard" element={<SellerDashboard />} />
    <Route path="/seller/products" element={<MyProducts />} />
    <Route path="/seller/products/add" element={<AddProduct />} />
    <Route path="/seller/products/edit/:id" element={<EditProduct />} />
    <Route path="/seller/orders" element={<SellerOrders />} />
    <Route path="/seller/profile" element={<SellerProfile />} />
  </Route>
</Route>

<Route path="/seller/register" element={<GsapRoute><SellerRegister /></GsapRoute>} />


{/* Admin routes */}
<Route path="/admin/login" element={<GsapRoute><AdminLogin /></GsapRoute>} />

<Route element={<RoleRoute allowedRoles={["admin"]} />}>
  <Route element={<AdminLayout />}>
    <Route path="/admin/dashboard" element={<AdminDashboard />} />
    <Route path="/admin/users" element={<Users />} />
    <Route path="/admin/sellers" element={<Sellers />} />
    <Route path="/admin/products" element={<AdminProducts />} />
    <Route path="/admin/orders" element={<AdminOrders />} />
    <Route path="/admin/payments" element={<AdminPayments />} />
    <Route path="/admin/categories" element={<Categories />} />
    <Route path="/admin/reviews" element={<AdminReviews />} />
  </Route>
</Route>


          <Route path="*" element={<NotFound />} />
        </Routes>
            </CartProvider>
          </WishlistProvider>
        </ShoppingActionProvider>
      </BrowserRouter>
    </AuthProvider>
  );
}
