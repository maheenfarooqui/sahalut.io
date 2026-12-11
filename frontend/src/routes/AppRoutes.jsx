import { lazy, Suspense } from "react";
import { Route, Routes } from "react-router-dom";
import ProtectedRoute from "./ProtectedRoute";
import GuestRoute from "./GuestRoute";
import { PageLoader } from "../components/ui/Spinner";

// Dashboard shell bhi lazy: landing/login page par iska JS load nahi hota
const DashboardLayout = lazy(() => import("../components/layout/DashboardLayout"));
// Har page alag chunk mein load hota hai (fast first load)
const LandingPage = lazy(() => import("../pages/landing/LandingPage"));
const LoginPage = lazy(() => import("../pages/auth/LoginPage"));
const SignupPage = lazy(() => import("../pages/auth/SignupPage"));
const GoogleSuccessPage = lazy(() => import("../pages/auth/GoogleSuccessPage"));
const TrackPage = lazy(() => import("../pages/public/TrackPage"));
const OverviewPage = lazy(() => import("../pages/dashboard/OverviewPage"));
const NotificationsPage = lazy(() => import("../pages/shared/NotificationsPage"));
const BookingsPage = lazy(() => import("../pages/shared/BookingsPage"));
const BookingDetailPage = lazy(() => import("../pages/shared/BookingDetailPage"));
const ReceiptPage = lazy(() => import("../pages/shared/ReceiptPage"));
const ServicesPage = lazy(() => import("../pages/customer/ServicesPage"));
const ProviderBookPage = lazy(() => import("../pages/customer/ProviderBookPage"));
const WalletPage = lazy(() => import("../pages/customer/WalletPage"));
const ApplyPage = lazy(() => import("../pages/provider/ApplyPage"));
const AvailabilityPage = lazy(() => import("../pages/provider/AvailabilityPage"));
const ProvidersAdminPage = lazy(() => import("../pages/admin/ProvidersAdminPage"));
const PaymentsAdminPage = lazy(() => import("../pages/admin/PaymentsAdminPage"));
const UsersAdminPage = lazy(() => import("../pages/admin/UsersAdminPage"));
const NotFoundPage = lazy(() => import("../pages/NotFoundPage"));

export default function AppRoutes() {
  return (
    <Suspense fallback={<PageLoader />}>
      <Routes>
        <Route path="/" element={<LandingPage />} />
        {/* Public: receipt ka QR code yahan khulta hai (limited info, login nahi chahiye) */}
        <Route path="/track" element={<TrackPage />} />
        <Route path="/track/:trackingNumber" element={<TrackPage />} />

        <Route element={<GuestRoute />}>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/signup" element={<SignupPage />} />
        </Route>

        {/* Google login ke baad backend yahan bhejta hai */}
        <Route path="/auth/google/success" element={<GoogleSuccessPage />} />

        <Route element={<ProtectedRoute />}>
          <Route path="/dashboard" element={<DashboardLayout />}>
            <Route index element={<OverviewPage />} />
            <Route path="notifications" element={<NotificationsPage />} />
            <Route path="bookings" element={<BookingsPage />} />
            <Route path="bookings/:id" element={<BookingDetailPage />} />
            <Route path="bookings/:id/receipt" element={<ReceiptPage />} />

            <Route element={<ProtectedRoute roles={["customer"]} />}>
              <Route path="services" element={<ServicesPage />} />
              <Route path="services/:providerId" element={<ProviderBookPage />} />
              <Route path="wallet" element={<WalletPage />} />
            </Route>

            <Route element={<ProtectedRoute roles={["provider"]} />}>
              <Route path="provider/apply" element={<ApplyPage />} />
              <Route path="provider/availability" element={<AvailabilityPage />} />
            </Route>

            <Route element={<ProtectedRoute roles={["admin"]} />}>
              <Route path="admin/providers" element={<ProvidersAdminPage />} />
              <Route path="admin/payments" element={<PaymentsAdminPage />} />
              <Route path="admin/users" element={<UsersAdminPage />} />
            </Route>
          </Route>
        </Route>

        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </Suspense>
  );
}
