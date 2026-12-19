import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Route, Routes } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import { jsonResponse, renderAt } from "../test/render";
import { Layout } from "./Layout";

const fetchMock = vi.fn();

function renderLayout() {
  return renderAt(
    "/patrimonio",
    <Routes>
      <Route element={<Layout />}>
        <Route path="/patrimonio" element={<h1>Contenuto</h1>} />
      </Route>
      <Route path="/login" element={<h1>Pagina login</h1>} />
    </Routes>,
  );
}

beforeEach(() => vi.stubGlobal("fetch", fetchMock));
afterEach(() => {
  vi.unstubAllGlobals();
  fetchMock.mockReset();
});

describe("Layout", () => {
  it("renders nav links with hrefs", () => {
    renderLayout();
    const nav = screen.getByRole("navigation");
    for (const [name, href] of [
      ["Patrimonio", "/patrimonio"],
      ["Movimenti", "/movimenti"],
      ["Report", "/movimenti/report"],
      ["Impostazioni", "/impostazioni"],
    ]) {
      expect(nav.querySelector(`a[href="${href}"]`)).toHaveTextContent(name);
    }
    expect(screen.getByRole("main")).toHaveTextContent("Contenuto");
  });

  it("Esci posts logout and navigates to /login", async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse(204));
    renderLayout();
    await userEvent.setup().click(screen.getByRole("button", { name: "Esci" }));
    expect(
      await screen.findByRole("heading", { name: "Pagina login" }),
    ).toBeInTheDocument();
    expect(fetchMock.mock.calls[0][0]).toBe("/api/v1/auth/logout");
    expect(fetchMock.mock.calls[0][1].method).toBe("POST");
  });

  it("Esci still navigates to /login when the logout request fails", async () => {
    fetchMock.mockRejectedValueOnce(new TypeError("Failed to fetch"));
    renderLayout();
    await userEvent.setup().click(screen.getByRole("button", { name: "Esci" }));
    expect(
      await screen.findByRole("heading", { name: "Pagina login" }),
    ).toBeInTheDocument();
  });

  it("has no axe violations", async () => {
    const { container } = renderLayout();
    expect(await axe(container)).toHaveNoViolations();
  });
});
