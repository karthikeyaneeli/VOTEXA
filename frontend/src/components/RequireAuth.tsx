import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { supabase } from "../services/supabase";
import { Alert, Spinner } from "./ui";

export default function RequireAuth({ admin = false }: { admin?: boolean }) {
  const { session, profile, loading } = useAuth();
  const location = useLocation();
  if (!supabase)
    return <Alert kind="info">Accounts need Supabase. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY (see README).</Alert>;
  if (loading) return <Spinner />;
  if (!session) return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
  if (admin && profile?.role !== "admin") return <Alert>This area is limited to administrators.</Alert>;
  return <Outlet />;
}
