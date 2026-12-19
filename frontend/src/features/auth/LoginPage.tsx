import { useMutation, useQueryClient } from "@tanstack/react-query";
import { type FormEvent, useState } from "react";
import { useNavigate } from "react-router";
import { api, ApiError } from "../../api/client";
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
    <main className="login">
      <h1>Accedi</h1>
      <form
        onSubmit={onSubmit}
        aria-describedby={message ? "login-error" : undefined}
      >
        <label htmlFor="username">Nome utente</label>
        <input
          id="username"
          autoComplete="username"
          required
          value={username}
          onChange={(e) => setUsername(e.target.value)}
        />
        <label htmlFor="password">Password</label>
        <input
          id="password"
          type="password"
          autoComplete="current-password"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        {message && (
          <p id="login-error" role="alert" className="error">
            {message}
          </p>
        )}
        <button type="submit" disabled={mutation.isPending}>
          Accedi
        </button>
      </form>
    </main>
  );
}
