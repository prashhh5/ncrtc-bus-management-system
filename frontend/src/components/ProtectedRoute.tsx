import { Navigate } from "react-router-dom";
import { useAuthStore } from "../store/authStore";
import type { Role } from "../types";

interface Props {
  children: React.ReactNode;
  roles?: Role[];
}

export default function ProtectedRoute({ children, roles }: Props) {
  const { token, user } = useAuthStore();

  if (!token || !user) {
    return <Navigate to="/login" replace />;
  }

  if (roles && !roles.includes(user.role as Role)) {
    // Drivers trying to access admin pages go to /driver
    if (user.role === "driver" || user.role === "conductor") {
      return <Navigate to="/driver" replace />;
    }
    return <Navigate to="/" replace />;
  }

  return <>{children}</>;
}
