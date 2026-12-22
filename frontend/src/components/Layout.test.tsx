import { act, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Route, Routes } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import { currentMonth } from "../format";
import { jsonResponse, renderAt } from "../test/render";
import { Layout } from "./Layout";

const fetchMock = vi.fn();

const page = (
  <>
    <h1>Contenuto</h1>
    <button type="button">Altro</button>
  </>
);

function renderLayout(path = "/patrimonio") {
  return renderAt(
    path,
    <Routes>
      <Route element={<Layout />}>
        <Route path="/patrimonio" element={page} />
        <Route path="/patrimonio/posizioni" element={page} />
        <Route path="/patrimonio/:month" element={page} />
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
      ["Inserisci mese", `/patrimonio/${currentMonth()}`],
      ["Posizioni", "/patrimonio/posizioni"],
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

  it.each([
    ["/patrimonio", "Patrimonio"],
    ["/patrimonio/2026-11", "Inserisci mese"],
    ["/patrimonio/posizioni", "Posizioni"],
  ])("marks only the current page at %s", (path, name) => {
    renderLayout(path);
    const current = screen
      .getAllByRole("link")
      .filter((link) => link.getAttribute("aria-current") === "page")
      .map((link) => link.textContent);
    expect(current).toEqual([name]);
  });

  it("opens the phone menu and closes it after a choice", async () => {
    const user = userEvent.setup();
    renderLayout();
    const button = screen.getByRole("button", { name: "Apri menu" });
    expect(button).toHaveAttribute("aria-expanded", "false");
    await user.click(button);
    expect(button).toHaveAccessibleName("Chiudi menu");
    expect(button).toHaveAttribute("aria-expanded", "true");
    const menu = within(screen.getByRole("banner")).getByRole("navigation");
    await user.click(within(menu).getByRole("link", { name: "Posizioni" }));
    expect(menu).not.toBeInTheDocument();
    expect(button).toHaveAccessibleName("Apri menu");
  });

  it("closes the phone menu when the focus leaves it", async () => {
    renderLayout();
    await userEvent
      .setup()
      .click(screen.getByRole("button", { name: "Apri menu" }));
    expect(screen.getAllByRole("navigation")).toHaveLength(2);
    act(() => screen.getByRole("button", { name: "Altro" }).focus());
    expect(screen.getAllByRole("navigation")).toHaveLength(1);
  });

  it("has no axe violations", async () => {
    const { container } = renderLayout();
    expect(await axe(container)).toHaveNoViolations();
    await userEvent
      .setup()
      .click(screen.getByRole("button", { name: "Apri menu" }));
    // CSS shows only one of the two menus; jsdom does not apply it.
    const rules = { "landmark-unique": { enabled: false } };
    expect(await axe(container, { rules })).toHaveNoViolations();
  });
});
