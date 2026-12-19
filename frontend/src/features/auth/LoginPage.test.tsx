import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Route, Routes } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import { jsonResponse, renderAt } from "../../test/render";
import { LoginPage } from "./LoginPage";

const fetchMock = vi.fn();

function renderLogin() {
  return renderAt(
    "/login",
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/patrimonio" element={<h1>Pagina patrimonio</h1>} />
    </Routes>,
  );
}

async function submit(password: string) {
  const user = userEvent.setup();
  await user.type(screen.getByLabelText("Nome utente"), "owner");
  await user.type(screen.getByLabelText("Password"), password);
  await user.click(screen.getByRole("button", { name: "Accedi" }));
}

beforeEach(() => {
  vi.stubGlobal("fetch", fetchMock);
  document.cookie = "XSRF-TOKEN=abc";
});

afterEach(() => {
  vi.unstubAllGlobals();
  fetchMock.mockReset();
  document.cookie = "XSRF-TOKEN=; expires=Thu, 01 Jan 1970 00:00:00 GMT";
});

describe("LoginPage", () => {
  it("has no axe violations", async () => {
    const { container } = renderLogin();
    expect(await axe(container)).toHaveNoViolations();
  });

  it("has a heading and labelled inputs", () => {
    renderLogin();
    expect(screen.getByRole("heading", { name: "Accedi" })).toBeInTheDocument();
    expect(screen.getByLabelText("Nome utente")).toHaveAttribute(
      "autocomplete",
      "username",
    );
    expect(screen.getByLabelText("Password")).toHaveAttribute(
      "type",
      "password",
    );
  });

  it("wrong password shows the error and stays on /login", async () => {
    fetchMock.mockResolvedValueOnce(
      jsonResponse(401, { status: 401, detail: "Bad credentials" }),
    );
    renderLogin();
    await submit("wrong");
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Nome utente o password errati.",
    );
    expect(screen.getByRole("heading", { name: "Accedi" })).toBeInTheDocument();
  });

  it("success navigates to /patrimonio and stores the current user", async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse(200, { username: "owner" }));
    const { queryClient } = renderLogin();
    await submit("test-password");
    expect(
      await screen.findByRole("heading", { name: "Pagina patrimonio" }),
    ).toBeInTheDocument();
    expect(queryClient.getQueryData(["auth", "me"])).toEqual({
      username: "owner",
    });
    expect(fetchMock.mock.calls[0][0]).toBe("/api/v1/auth/login");
  });

  it("gets a CSRF cookie first when there is none", async () => {
    document.cookie = "XSRF-TOKEN=; expires=Thu, 01 Jan 1970 00:00:00 GMT";
    vi.stubGlobal("location", { pathname: "/login", assign: vi.fn() });
    fetchMock
      .mockResolvedValueOnce(jsonResponse(401))
      .mockResolvedValueOnce(jsonResponse(200, { username: "owner" }));
    renderLogin();
    await submit("test-password");
    await screen.findByRole("heading", { name: "Pagina patrimonio" });
    expect(fetchMock.mock.calls.map((call) => call[0])).toEqual([
      "/api/v1/auth/me",
      "/api/v1/auth/login",
    ]);
  });
});
