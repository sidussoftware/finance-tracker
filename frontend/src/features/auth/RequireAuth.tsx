import { Navigate, Outlet } from "react-router";
import { useCurrentUser } from "./useCurrentUser";

export function RequireAuth() {
  const { isPending, isError } = useCurrentUser();
  if (isPending) return null;
  if (isError) return <Navigate to="/login" replace />;
  return <Outlet />;
}
