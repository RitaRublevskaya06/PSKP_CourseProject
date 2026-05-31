import { Routes, Route, Navigate } from 'react-router-dom';
import Layout from './components/Layout';
import ProtectedRoute from './components/ProtectedRoute';
import { HomePage, PublicReviewsPage, RoomsPage, ServicesPage } from './pages/publicPages';
import {
  LoginPage,
  RegisterPage,
  ClientProfilePage,
  ClientPetsPage,
  ClientSearchPage,
  ClientBookingsPage,
  ClientCreateBookingPage,
  ClientReviewPage,
  ClientVideoPage
} from './pages/clientPages';
import { StaffPage, StaffCarePage, StaffReceptionPage, StaffCamerasPage } from './pages/staffPages';
import {
  AdminReviewsPage,
  AdminPage,
  AdminRoomsPage,
  AdminServicesPage,
  AdminBookingsPage,
  AdminEmployeesPage
} from './pages/adminPages';
import { ROLE_IDS } from './constants';

export default function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<Layout />}>
        <Route index element={<HomePage />} />
        <Route path="reviews" element={<PublicReviewsPage />} />
        <Route path="rooms" element={<RoomsPage />} />
        <Route path="services" element={<ServicesPage />} />
        <Route path="register" element={<RegisterPage />} />
        <Route path="login" element={<LoginPage />} />
        <Route path="client" element={<ProtectedRoute allowRoles={[ROLE_IDS.CLIENT]}><Navigate to="/" replace /></ProtectedRoute>} />
        <Route path="client/profile" element={<ProtectedRoute allowRoles={[ROLE_IDS.CLIENT]}><ClientProfilePage /></ProtectedRoute>} />
        <Route path="client/pets" element={<ProtectedRoute allowRoles={[ROLE_IDS.CLIENT]}><ClientPetsPage /></ProtectedRoute>} />
        <Route path="client/search" element={<ProtectedRoute allowRoles={[ROLE_IDS.CLIENT]}><ClientSearchPage /></ProtectedRoute>} />
        <Route path="client/create-booking" element={<ProtectedRoute allowRoles={[ROLE_IDS.CLIENT]}><ClientCreateBookingPage /></ProtectedRoute>} />
        <Route path="client/bookings" element={<ProtectedRoute allowRoles={[ROLE_IDS.CLIENT]}><ClientBookingsPage /></ProtectedRoute>} />
        <Route path="client/review" element={<ProtectedRoute allowRoles={[ROLE_IDS.CLIENT]}><ClientReviewPage /></ProtectedRoute>} />
        <Route path="client/video" element={<ProtectedRoute allowRoles={[ROLE_IDS.CLIENT]}><ClientVideoPage /></ProtectedRoute>} />
        <Route path="staff" element={<ProtectedRoute allowRoles={[ROLE_IDS.EMPLOYEE, ROLE_IDS.ADMIN]}><StaffPage /></ProtectedRoute>} />
        <Route path="staff/pet-info" element={<ProtectedRoute allowRoles={[ROLE_IDS.EMPLOYEE, ROLE_IDS.ADMIN]}><Navigate to="/staff" replace /></ProtectedRoute>} />
        <Route path="staff/care" element={<ProtectedRoute allowRoles={[ROLE_IDS.EMPLOYEE, ROLE_IDS.ADMIN]}><StaffCarePage /></ProtectedRoute>} />
        <Route path="staff/reception" element={<ProtectedRoute allowRoles={[ROLE_IDS.EMPLOYEE, ROLE_IDS.ADMIN]}><StaffReceptionPage /></ProtectedRoute>} />
        <Route path="staff/cameras" element={<ProtectedRoute allowRoles={[ROLE_IDS.EMPLOYEE, ROLE_IDS.ADMIN]}><StaffCamerasPage /></ProtectedRoute>} />
        <Route path="admin/reviews" element={<ProtectedRoute allowRoles={[ROLE_IDS.ADMIN]}><AdminReviewsPage /></ProtectedRoute>} />
        <Route path="admin" element={<ProtectedRoute allowRoles={[ROLE_IDS.ADMIN]}><AdminPage /></ProtectedRoute>} />
        <Route path="admin/rooms" element={<ProtectedRoute allowRoles={[ROLE_IDS.ADMIN]}><AdminRoomsPage /></ProtectedRoute>} />
        <Route path="admin/services" element={<ProtectedRoute allowRoles={[ROLE_IDS.ADMIN]}><AdminServicesPage /></ProtectedRoute>} />
        <Route path="admin/bookings" element={<ProtectedRoute allowRoles={[ROLE_IDS.ADMIN]}><AdminBookingsPage /></ProtectedRoute>} />
        <Route path="admin/employees" element={<ProtectedRoute allowRoles={[ROLE_IDS.ADMIN]}><AdminEmployeesPage /></ProtectedRoute>} />
      </Route>
    </Routes>
  );
}
