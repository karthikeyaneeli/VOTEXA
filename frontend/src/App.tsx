import { lazy, Suspense, useEffect } from "react";
import { Route, Routes, useLocation } from "react-router-dom";
import { Spinner } from "./components/ui";
import RequireAuth from "./components/RequireAuth";
import AppLayout from "./layouts/AppLayout";
import PublicLayout from "./layouts/PublicLayout";
import Landing from "./pages/Landing";
import Login from "./pages/Login";
import Register from "./pages/Register";
import Dashboard from "./pages/Dashboard";
import WalletPage from "./pages/WalletPage";
import Elections from "./pages/Elections";
import ElectionDetails from "./pages/ElectionDetails";
import Candidates from "./pages/Candidates";
import Vote from "./pages/Vote";
import Confirm from "./pages/Confirm";
import Verify from "./pages/Verify";
import Profile from "./pages/Profile";
import About from "./pages/About";
import NotFound from "./pages/NotFound";
import ElectionManagement from "./pages/admin/ElectionManagement";
import CandidateManagement from "./pages/admin/CandidateManagement";
import Eligibility from "./pages/admin/Eligibility";

// Chart-heavy pages load on demand.
const Results = lazy(() => import("./pages/Results"));
const AdminDashboard = lazy(() => import("./pages/admin/AdminDashboard"));

export default function App() {
  const { pathname } = useLocation();
  useEffect(() => {
  window.scrollTo(0, 0);
}, [pathname]);
  return (
    <Suspense fallback={<Spinner />}>
      <Routes>
        <Route element={<PublicLayout />}>
          <Route index element={<Landing />} />
          <Route path="login" element={<Login />} />
          <Route path="register" element={<Register />} />
        </Route>
        <Route element={<AppLayout />}>
          <Route path="elections" element={<Elections />} />
          <Route path="elections/:id" element={<ElectionDetails />} />
          <Route path="candidates" element={<Candidates />} />
          <Route path="results" element={<Results />} />
          <Route path="verify" element={<Verify />} />
          <Route path="wallet" element={<WalletPage />} />
          <Route path="about" element={<About />} />
          <Route element={<RequireAuth />}>
            <Route path="dashboard" element={<Dashboard />} />
            <Route path="elections/:id/vote" element={<Vote />} />
            <Route path="elections/:id/confirm" element={<Confirm />} />
            <Route path="profile" element={<Profile />} />
          </Route>
          <Route element={<RequireAuth admin />}>
            <Route path="admin" element={<AdminDashboard />} />
            <Route path="admin/elections" element={<ElectionManagement />} />
            <Route path="admin/candidates" element={<CandidateManagement />} />
            <Route path="admin/voters" element={<Eligibility />} />
          </Route>
          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
    </Suspense>
  );
}
