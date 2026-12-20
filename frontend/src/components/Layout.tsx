import { useQueryClient } from "@tanstack/react-query";
import { NavLink, Outlet, useNavigate } from "react-router";
import { api } from "../api/client";

const links = [
  ["/patrimonio", "Patrimonio"],
  ["/movimenti", "Movimenti"],
  ["/movimenti/report", "Report"],
  ["/impostazioni", "Impostazioni"],
] as const;

export function Layout() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  async function logout() {
    try {
      await api("/auth/logout", { method: "POST" });
    } catch {
      // Leave the app anyway: an unreachable server must not keep the owner "logged in" here.
    }
    queryClient.clear();
    navigate("/login", { replace: true });
  }

  return (
    <>
      <header>
        <nav aria-label="Principale">
          <ul>
            {links.map(([to, label]) => (
              <li key={to}>
                <NavLink to={to} end>
                  {label}
                </NavLink>
              </li>
            ))}
          </ul>
          <button type="button" onClick={logout}>
            Esci
          </button>
        </nav>
      </header>
      <main>
        <Outlet />
      </main>
    </>
  );
}
