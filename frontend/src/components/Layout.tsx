import { useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeftRight,
  CalendarPlus,
  ChartColumn,
  LogOut,
  type LucideIcon,
  Menu,
  PiggyBank,
  Settings,
  Wallet,
  X,
} from "lucide-react";
import { Fragment, useState } from "react";
import {
  Link,
  matchPath,
  Outlet,
  useLocation,
  useNavigate,
} from "react-router";
import { api } from "../api/client";
import { currentMonth } from "../format";

/** `match` replaces the exact match on `to` for the item that covers many pages. */
type Item = { to: string; label: string; icon: LucideIcon; match?: RegExp };

const groups = (): Item[][] => [
  [
    { to: "/patrimonio", label: "Patrimonio", icon: PiggyBank },
    {
      to: `/patrimonio/${currentMonth()}`,
      label: "Inserisci mese",
      icon: CalendarPlus,
      match: /^\/patrimonio\/\d/,
    },
    { to: "/patrimonio/posizioni", label: "Posizioni", icon: Wallet },
  ],
  [
    { to: "/movimenti", label: "Movimenti", icon: ArrowLeftRight },
    { to: "/movimenti/report", label: "Report", icon: ChartColumn },
  ],
  [{ to: "/impostazioni", label: "Impostazioni", icon: Settings }],
];

const ITEM = "flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm";
const IDLE = "text-ink-2 hover:bg-surface-2 hover:text-ink";

function Brand() {
  return (
    <div className="flex items-center gap-2 px-3 py-2">
      <div className="flex size-7 items-center justify-center rounded-lg bg-accent-fill text-white">
        <PiggyBank className="size-4" aria-hidden />
      </div>
      <span className="text-sm font-semibold">Finance Tracker</span>
    </div>
  );
}

export function Layout() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);

  async function logout() {
    try {
      await api("/auth/logout", { method: "POST" });
    } catch {
      // Leave the app anyway: an unreachable server must not keep the owner "logged in" here.
    }
    queryClient.clear();
    navigate("/login", { replace: true });
  }

  const menu = (
    <>
      <nav aria-label="Principale">
        {groups().map((items, index) => (
          <Fragment key={items[0].to}>
            {index > 0 && <hr className="mx-3 my-1.5 border-line" />}
            <ul className="flex flex-col gap-0.5">
              {items.map(({ to, label, icon: Icon, match }) => {
                const active = match
                  ? match.test(pathname)
                  : matchPath(to, pathname) !== null;
                return (
                  <li key={to}>
                    <Link
                      to={to}
                      aria-current={active ? "page" : undefined}
                      onClick={() => setOpen(false)}
                      className={`${ITEM} ${active ? "bg-accent-soft font-medium text-accent" : IDLE}`}
                    >
                      <Icon className="size-4" aria-hidden />
                      {label}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </Fragment>
        ))}
      </nav>
      <div className="border-t border-line pt-3">
        <button
          type="button"
          onClick={logout}
          className={`w-full ${ITEM} ${IDLE}`}
        >
          <LogOut className="size-4" aria-hidden />
          Esci
        </button>
      </div>
    </>
  );

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[15rem_minmax(0,1fr)]">
      {/* Desktop */}
      <div className="hidden border-r border-line bg-surface lg:block">
        <div className="sticky top-0 flex h-dvh flex-col gap-3 overflow-y-auto p-3">
          <Brand />
          <div className="flex grow flex-col justify-between gap-3">{menu}</div>
        </div>
      </div>

      {/* Phone. The menu lies over the page and closes when the focus moves there, so it never hides it. */}
      <header
        className="sticky top-0 z-20 border-b border-line bg-surface lg:hidden"
        onBlur={(e) => {
          // Without a relatedTarget the focus went nowhere: Safari does not focus clicked links.
          if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget))
            setOpen(false);
        }}
      >
        <div className="flex h-13 items-center justify-between px-1 sm:px-3">
          <Brand />
          <button
            type="button"
            aria-label={open ? "Chiudi menu" : "Apri menu"}
            aria-expanded={open}
            onClick={() => setOpen(!open)}
            className="rounded-md p-2 text-ink-2 hover:bg-surface-2"
          >
            {open ? (
              <X className="size-5" aria-hidden />
            ) : (
              <Menu className="size-5" aria-hidden />
            )}
          </button>
        </div>
        {open && (
          <div className="absolute inset-x-0 top-full flex max-h-[calc(100dvh-3.5rem)] flex-col gap-3 overflow-y-auto border-b border-line bg-surface p-3">
            {menu}
          </div>
        )}
      </header>

      <main className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 lg:py-8">
        <Outlet />
      </main>
    </div>
  );
}
