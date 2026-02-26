// app routes
import { createBrowserRouter } from "react-router-dom";
import Layout from "./components/Layout.jsx";
import Home from "./pages/Home.jsx";
import Category from "./pages/Category.jsx";
import TourDetail from "./pages/TourDetail.jsx";
import Login from "./pages/Login.jsx";
import Account from "./pages/Account.jsx";
import Checkout from "./pages/Checkout.jsx";
import NotFound from "./pages/NotFound.jsx";

// admin routes 
import AdminRoute from "./routes/AdminRoute.jsx";
import AdminLayout from "./components/admin/AdminLayout.jsx";
import ManageTours from "./pages/admin/ManageTours.jsx";
import ManageUsers from "./pages/admin/ManageUsers.jsx";
import AdminBookings from "./pages/admin/Bookings.jsx";
import AdminBookingsDetail from "./pages/admin/BookingsDetail.jsx";

export const router = createBrowserRouter([
  {
    path: "/",
    element: <Layout />,
    children: [
      { index: true, element: <Home /> },
      { path: "category/:id", element: <Category /> },
      { path: "tour/:id", element: <TourDetail /> },
      { path: "login", element: <Login /> },
      { path: "account", element: <Account /> },
      { path: "checkout", element: <Checkout /> },

      {
        path: "admin",
        element: (
          <AdminRoute>
            <AdminLayout />
          </AdminRoute>
        ),
        children: [
          { index: true, element: <ManageTours /> },
          { path: "tours", element: <ManageTours /> },
          { path: "users", element: <ManageUsers /> },
          { path: "bookings", element: <AdminBookings /> },
          { path: "bookings/:tourId", element: <AdminBookingsDetail /> },
          { path: "*", element: <NotFound /> },
        ],
      },

      { path: "*", element: <NotFound /> },
    ],
  },
]);
