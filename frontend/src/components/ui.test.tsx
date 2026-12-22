import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { describe, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import {
  Badge,
  Button,
  ButtonLink,
  Card,
  EmptyState,
  ErrorAlert,
  Loading,
  Modal,
  PageHeader,
} from "./ui";

describe("Modal", () => {
  it("mounts its content only while open", () => {
    const { rerender } = render(
      <Modal title="Titolo" open={false} onClose={() => {}}>
        Contenuto
      </Modal>,
    );
    expect(screen.queryByText("Contenuto")).not.toBeInTheDocument();
    rerender(
      <Modal title="Titolo" open onClose={() => {}}>
        Contenuto
      </Modal>,
    );
    const dialog = screen.getByRole("dialog", { name: "Titolo" });
    expect(within(dialog).getByText("Contenuto")).toBeInTheDocument();
  });

  it("closes with its button and with Escape", async () => {
    const onClose = vi.fn();
    render(
      <Modal title="Titolo" open onClose={onClose}>
        Contenuto
      </Modal>,
    );
    await userEvent
      .setup()
      .click(screen.getByRole("button", { name: "Chiudi" }));
    expect(onClose).toHaveBeenCalledTimes(1);
    // What the browser fires on Escape.
    fireEvent(
      screen.getByRole("dialog"),
      new Event("cancel", { cancelable: true }),
    );
    expect(onClose).toHaveBeenCalledTimes(2);
  });
});

it("Card is a region named by its title", () => {
  render(<Card title="Titolo">Contenuto</Card>);
  expect(screen.getByRole("region", { name: "Titolo" })).toHaveTextContent(
    "Contenuto",
  );
});

it("Button submits only when asked to", () => {
  render(
    <>
      <Button>Uno</Button>
      <Button type="submit">Due</Button>
    </>,
  );
  expect(screen.getByRole("button", { name: "Uno" })).toHaveAttribute(
    "type",
    "button",
  );
  expect(screen.getByRole("button", { name: "Due" })).toHaveAttribute(
    "type",
    "submit",
  );
});

it("has no axe violations", async () => {
  const { container } = render(
    <MemoryRouter>
      <main>
        <PageHeader
          title="Pagina"
          actions={<ButtonLink to="/altro">Altro</ButtonLink>}
        />
        <Card title="Titolo">
          <Badge>Archiviata</Badge>
          <Loading />
          <ErrorAlert>Errore</ErrorAlert>
          <EmptyState>Vuoto</EmptyState>
          <Button variant="primary">Salva</Button>
          <Button variant="danger">Elimina</Button>
        </Card>
        <Modal title="Finestra" open onClose={() => {}}>
          Contenuto
        </Modal>
      </main>
    </MemoryRouter>,
  );
  expect(await axe(container)).toHaveNoViolations();
});
