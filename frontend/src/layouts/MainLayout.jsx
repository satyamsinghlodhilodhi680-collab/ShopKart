
import { Outlet } from "react-router-dom";
import Navbar from "../components/Navbar.jsx";
import Footer from "../components/Footer.jsx";
import AiShoppingAssistant from "../components/AiShoppingAssistant.jsx";
import { useAuth } from "../hooks/useAuth.js";
import GsapRoute from "../components/GsapRoute.jsx";

export default function MainLayout() {
  const { user } = useAuth();

  return (
    <div className="flex min-h-screen flex-col bg-shop-canvas">
      <Navbar />

      <main className="flex-1">
        <GsapRoute>
          <Outlet />
        </GsapRoute>
      </main>

      {user?.role === "customer" && <AiShoppingAssistant />}
      <Footer />
    </div>
  );
}
