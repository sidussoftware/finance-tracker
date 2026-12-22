import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import { jsonResponse, renderAt } from "../../test/render";
import { SettingsPage } from "./SettingsPage";
import type { Category, Tag } from "./types";

const fetchMock = vi.fn();
const confirmMock = vi.fn();

const casa: Category = {
  id: "c1",
  name: "Casa",
  type: "EXPENSE",
  transactionCount: 3,
};
const regali: Category = {
  id: "c2",
  name: "Regali",
  type: "EXPENSE",
  transactionCount: 0,
};
const stipendio: Category = {
  id: "c3",
  name: "Stipendio",
  type: "INCOME",
  transactionCount: 1,
};
const auto: Tag = { id: "t1", name: "Auto", transactionCount: 12 };
const grecia: Tag = { id: "t2", name: "Grecia", transactionCount: 1 };
const nuova: Tag = { id: "t3", name: "Mai usata", transactionCount: 0 };

function server(
  write: (url: string, init: RequestInit) => Response = () => jsonResponse(500),
  categories = () => [casa, regali, stipendio],
) {
  fetchMock.mockImplementation((url: string, init: RequestInit = {}) => {
    if ((init.method ?? "GET") !== "GET")
      return Promise.resolve(write(url, init));
    const content = url.startsWith("/api/v1/categories")
      ? categories()
      : [auto, grecia, nuova];
    return Promise.resolve(
      jsonResponse(200, {
        content,
        page: { size: 100, number: 0, totalElements: 3, totalPages: 1 },
      }),
    );
  });
}

const writes = () =>
  fetchMock.mock.calls
    .filter(([, init]) => (init?.method ?? "GET") !== "GET")
    .map(([url, init]) => [
      init.method,
      url,
      init.body ? JSON.parse(init.body) : null,
    ]);

async function open() {
  const { container } = renderAt("/impostazioni", <SettingsPage />);
  await screen.findByText("Casa");
  await screen.findByText("Auto");
  return Object.assign(userEvent.setup(), { container });
}

const closed = () =>
  waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());

beforeEach(() => {
  vi.stubGlobal("fetch", fetchMock);
  vi.stubGlobal("confirm", confirmMock);
  confirmMock.mockReturnValue(true);
});

afterEach(() => {
  vi.unstubAllGlobals();
  fetchMock.mockReset();
  confirmMock.mockReset();
});

describe("SettingsPage", () => {
  it("lists categories by type and tags", async () => {
    server();
    await open();
    const names = (list: string) =>
      within(screen.getByRole("list", { name: list }))
        .getAllByRole("listitem")
        .map((item) => item.querySelector("p")!.textContent);
    expect(names("Uscite")).toEqual(["Casa", "Regali"]);
    expect(names("Entrate")).toEqual(["Stipendio"]);
    expect(names("Etichette")).toEqual(["Auto", "Grecia", "Mai usata"]);
  });

  it("creates a category", async () => {
    server(() => jsonResponse(201, regali));
    const user = await open();
    await user.click(screen.getByRole("button", { name: "Nuova categoria" }));
    const form = screen.getByRole("form", { name: "Nuova categoria" });
    await user.type(within(form).getByLabelText("Nome"), "Bonus");
    await user.selectOptions(within(form).getByLabelText("Tipo"), "Entrata");
    await user.click(within(form).getByRole("button", { name: "Aggiungi" }));
    await closed();
    expect(writes()).toEqual([
      ["POST", "/api/v1/categories", { name: "Bonus", type: "INCOME" }],
    ]);
  });

  it("creates and renames a tag, which has no type", async () => {
    server(() => jsonResponse(200, auto));
    const user = await open();
    await user.click(screen.getByRole("button", { name: "Nuova etichetta" }));
    expect(screen.queryByLabelText("Tipo")).not.toBeInTheDocument();
    await user.type(screen.getByLabelText("Nome"), "Moto");
    await user.click(screen.getByRole("button", { name: "Aggiungi" }));
    await closed();
    await user.click(screen.getByRole("button", { name: "Modifica Auto" }));
    await user.type(screen.getByLabelText("Nome"), " nuova");
    await user.click(screen.getByRole("button", { name: "Salva" }));
    await closed();
    expect(writes()).toEqual([
      ["POST", "/api/v1/tags", { name: "Moto" }],
      ["PUT", "/api/v1/tags/t1", { name: "Auto nuova" }],
    ]);
  });

  it("locks the type of a used category", async () => {
    server();
    const user = await open();
    await user.click(screen.getByRole("button", { name: "Modifica Casa" }));
    expect(screen.getByLabelText("Tipo")).toBeDisabled();
    expect(
      screen.getByText("Il tipo non si cambia: la categoria ha dei movimenti."),
    ).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Annulla" }));
    await user.click(screen.getByRole("button", { name: "Modifica Regali" }));
    expect(screen.getByLabelText("Tipo")).toBeEnabled();
  });

  it("gives the focus back to a category that changed type", async () => {
    let type: Category["type"] = "EXPENSE";
    server(
      () => {
        type = "INCOME";
        return jsonResponse(200, { ...regali, type });
      },
      () => [casa, { ...regali, type }],
    );
    const user = await open();
    await user.click(screen.getByRole("button", { name: "Modifica Regali" }));
    await user.selectOptions(screen.getByLabelText("Tipo"), "Entrata");
    await user.click(screen.getByRole("button", { name: "Salva" }));
    await closed();
    expect(
      within(screen.getByRole("list", { name: "Entrate" })).getByRole(
        "button",
        { name: "Modifica Regali" },
      ),
    ).toHaveFocus();
  });

  it("shows a refused name in the dialog", async () => {
    server(() =>
      jsonResponse(409, {
        status: 409,
        detail: "Esiste già una categoria con questo nome.",
      }),
    );
    const user = await open();
    await user.click(screen.getByRole("button", { name: "Nuova categoria" }));
    await user.type(screen.getByLabelText("Nome"), "casa");
    await user.click(screen.getByRole("button", { name: "Aggiungi" }));
    expect(
      await within(screen.getByRole("dialog")).findByRole("alert"),
    ).toHaveTextContent("Esiste già una categoria con questo nome.");
  });

  it("shows why a category cannot be deleted", async () => {
    const detail =
      "La categoria ha dei movimenti: spostali prima in un'altra categoria.";
    server(() => jsonResponse(409, { status: 409, detail }));
    const user = await open();
    await user.click(screen.getByRole("button", { name: "Elimina Casa" }));
    expect(confirmMock).toHaveBeenCalledWith("Eliminare la categoria Casa?");
    expect(await screen.findByRole("alert")).toHaveTextContent(detail);
  });

  it.each([
    ["Auto", "Eliminare l'etichetta Auto? Verrà tolta da 12 movimenti."],
    ["Grecia", "Eliminare l'etichetta Grecia? Verrà tolta da 1 movimento."],
    ["Mai usata", "Eliminare l'etichetta Mai usata?"],
  ])("asks before deleting the tag %s", async (name, question) => {
    server(() => jsonResponse(204));
    const user = await open();
    confirmMock.mockReturnValueOnce(false);
    await user.click(screen.getByRole("button", { name: `Elimina ${name}` }));
    expect(confirmMock).toHaveBeenLastCalledWith(question);
    expect(writes()).toEqual([]);
    await user.click(screen.getByRole("button", { name: `Elimina ${name}` }));
    await waitFor(() => expect(writes()).toHaveLength(1));
    expect(writes()[0][0]).toBe("DELETE");
  });

  it("keeps the focus in the list after a delete, refused or not", async () => {
    let refuse = true;
    let categories = [casa, regali, stipendio];
    server(
      () =>
        refuse
          ? jsonResponse(409, { status: 409, detail: "No." })
          : jsonResponse(204),
      () => categories,
    );
    const user = await open();
    const edit = (name: string) =>
      screen.getByRole("button", { name: `Modifica ${name}` });
    await user.click(screen.getByRole("button", { name: "Elimina Regali" }));
    await waitFor(() => expect(edit("Regali")).toHaveFocus());
    refuse = false;
    categories = [casa, stipendio];
    await user.click(screen.getByRole("button", { name: "Elimina Regali" }));
    await waitFor(() => expect(edit("Casa")).toHaveFocus());
  });

  it("has no axe violations", async () => {
    server();
    const user = await open();
    expect(await axe(user.container)).toHaveNoViolations();
    await user.click(screen.getByRole("button", { name: "Nuova categoria" }));
    expect(await axe(user.container)).toHaveNoViolations();
  });
});
