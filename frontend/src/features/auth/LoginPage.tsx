import { useMutation, useQueryClient } from "@tanstack/react-query";
import { LockKeyhole } from "lucide-react";
import { type FormEvent, useState } from "react";
import { useNavigate } from "react-router";
import { api, ApiError } from "../../api/client";
import { Button, ErrorAlert } from "../../components/ui";
import { type CurrentUser, currentUserKey } from "./useCurrentUser";

async function login(credentials: { username: string; password: string }) {
  // The login POST needs the CSRF cookie, which the server sets on any API response.
  if (!document.cookie.includes("XSRF-TOKEN="))
    await api("/auth/me").catch(() => undefined);
  return api<CurrentUser>("/auth/login", {
    method: "POST",
    body: JSON.stringify(credentials),
  });
}

export function LoginPage() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const mutation = useMutation({
    mutationFn: login,
    onSuccess: (user) => {
      queryClient.setQueryData(currentUserKey, user);
      navigate("/patrimonio", { replace: true });
    },
  });

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    mutation.mutate({ username, password });
  }

  const error = mutation.error;
  const message =
    error instanceof ApiError && error.status === 401
      ? "Nome utente o password errati."
      : error
        ? "Accesso non riuscito. Riprova."
        : null;

  return (
    <main className="flex min-h-dvh items-center justify-center p-4">
      <div className="card w-full max-w-sm p-6">
        <div className="mb-6 flex items-center gap-3">
          <div className="flex size-10 items-center justify-center rounded-xl bg-accent-soft text-accent">
            <LockKeyhole className="size-5" aria-hidden />
          </div>
          <div>
            <h1 className="text-lg font-semibold">Accedi</h1>
            <p className="text-sm text-ink-2">Finance Tracker</p>
          </div>
        </div>
        <form
          onSubmit={onSubmit}
          aria-describedby={message ? "login-error" : undefined}
          className="flex flex-col gap-4"
        >
          <div className="flex flex-col gap-1">
            <label
              htmlFor="username"
              className="text-xs font-medium text-ink-2"
            >
              Nome utente
            </label>
            <input
              id="username"
              className="input"
              autoComplete="username"
              required
              value={username}
              onChange={(e) => setUsername(e.target.value)}
            />
          </div>
          <div className="flex flex-col gap-1">
            <label
              htmlFor="password"
              className="text-xs font-medium text-ink-2"
            >
              Password
            </label>
            <input
              id="password"
              className="input"
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>
          {message && <ErrorAlert id="login-error">{message}</ErrorAlert>}
          <Button type="submit" variant="primary" disabled={mutation.isPending}>
            Accedi
          </Button>
        </form>
      </div>
    </main>
  );
}
