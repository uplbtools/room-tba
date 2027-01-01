import { fireEvent, render, screen } from "@testing-library/svelte";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import type { SuggestTarget } from "@lib/quick-suggest";
import { UPLOAD_MAX_BYTES } from "@lib/r2-upload-core";
import { contributeStore, mapToolsStore } from "@lib/store.svelte";
import {
  expectNoHorizontalOverflow,
  mountAtWidth,
} from "@test/layout-assertions";
import SuggestPage from "./SuggestPage.svelte";

const canteen: SuggestTarget = {
  kind: "hours",
  entityType: "place",
  id: 7,
  version: 3,
  name: "Student Union Canteen",
};
const ok = (body: unknown) => new Response(JSON.stringify(body));
const sent = { proposal: { id: 41, status: "pending", withdrawToken: "t" } };

describe("SuggestPage", () => {
  const fetchMock = vi.fn<typeof fetch>();
  const body = (call = 0) =>
    JSON.parse(String(fetchMock.mock.calls[call]?.[1]?.body));

  beforeEach(() => {
    localStorage.clear();
    fetchMock.mockReset();
    vi.stubGlobal("fetch", fetchMock);
    URL.createObjectURL = () => "blob:photo";
    URL.revokeObjectURL = () => {};
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    contributeStore.fromHub = false;
    mapToolsStore.close();
  });

  test("hours go out as one line, without an account or a name", async () => {
    fetchMock.mockResolvedValue(ok(sent));
    mountAtWidth(320);
    const { container } = render(SuggestPage, {
      props: { target: canteen, onclose: () => {} },
    });
    expectNoHorizontalOverflow(container);
    await fireEvent.click(screen.getByRole("button", { name: "Saturday" }));
    await fireEvent.click(
      screen.getByRole("button", { name: "Send for review" }),
    );
    expect(
      await screen.findByRole("heading", { name: "Thanks, we got it" }),
    ).toBeVisible();
    expect(body()).toMatchObject({
      entityType: "place",
      entityId: 7,
      baseVersion: 3,
      patch: { hours: "Mon to Sat, 7 AM to 6 PM" },
      submitterName: "Anonymous",
    });
  });

  test("offline keeps the answers", async () => {
    fetchMock.mockRejectedValueOnce(new TypeError("offline"));
    fetchMock.mockResolvedValue(ok(sent));
    render(SuggestPage, {
      props: {
        target: { ...canteen, kind: "class-room", entityType: "class" },
        onclose: () => {},
      },
    });
    await fireEvent.input(screen.getByLabelText("Room code"), {
      target: { value: "PSLH A" },
    });
    await fireEvent.click(
      screen.getByRole("button", { name: "Send for review" }),
    );
    expect(
      await screen.findByText("Your answers are still here"),
    ).toBeVisible();
    await fireEvent.click(screen.getByRole("button", { name: "Go back" }));
    expect(screen.getByLabelText("Room code")).toHaveValue("PSLH A");
    await fireEvent.click(
      screen.getByRole("button", { name: "Send for review" }),
    );
    expect(await screen.findByText("Waiting for review")).toBeVisible();
    expect(body(1).patch).toEqual({ roomCode: "PSLH A" });
  });

  test("says what is missing instead of sending nothing", async () => {
    render(SuggestPage, {
      props: {
        target: { ...canteen, kind: "comfort", entityType: "building" },
        onclose: () => {},
      },
    });
    await fireEvent.click(
      screen.getByRole("button", { name: "Send for review" }),
    );
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Pick at least one thing you’ve seen.",
    );
    expect(fetchMock).not.toHaveBeenCalled();
  });

  const pickPhoto = async (size: number) => {
    const file = new File(["x"], "front.jpg", { type: "image/jpeg" });
    Object.defineProperty(file, "size", { value: size });
    await fireEvent.change(screen.getByLabelText("Choose"), {
      target: { files: [file] },
    });
  };
  const photoProps = {
    props: {
      target: {
        ...canteen,
        kind: "photo" as const,
        entityType: "building" as const,
      },
      onclose: () => {},
    },
  };

  test("a photo that is too big is turned down at once", async () => {
    render(SuggestPage, photoProps);
    await pickPhoto(UPLOAD_MAX_BYTES + 3 * 1024 * 1024);
    expect(screen.getByText("That photo is too big")).toBeVisible();
    expect(
      screen.queryByRole("button", { name: "Send for review" }),
    ).toBeNull();
  });

  test("a photo joins the suggestion it was sent with", async () => {
    fetchMock.mockImplementation(async (url) => {
      const path = String(url);
      if (path.endsWith("/mine")) return new Response("{}", { status: 401 });
      if (path.endsWith("/upload")) return ok({ url: "https://r2/q/1.jpg" });
      return ok(sent);
    });
    render(SuggestPage, photoProps);
    await pickPhoto(1024);
    await fireEvent.click(
      screen.getByRole("button", { name: "Send for review" }),
    );
    expect(await screen.findByText("Waiting for review")).toBeVisible();
    const last = fetchMock.mock.calls.length - 1;
    expect(body(last)).toMatchObject({
      proposalId: 41,
      proposalToken: "t",
      patch: { imageUrl: "https://r2/q/1.jpg" },
    });
  });

  test("a photo that can't be uploaded leaves no empty suggestion behind", async () => {
    fetchMock.mockImplementation(async (url) => {
      const path = String(url);
      if (path.endsWith("/mine")) return new Response("{}", { status: 401 });
      if (path.endsWith("/upload")) return new Response("{}", { status: 503 });
      return ok(sent);
    });
    render(SuggestPage, photoProps);
    await pickPhoto(1024);
    await fireEvent.click(
      screen.getByRole("button", { name: "Send for review" }),
    );
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Photos can’t be sent right now.",
    );
    expect(String(fetchMock.mock.lastCall?.[0])).toBe(
      "/api/proposals/41/withdraw",
    );
  });
});
