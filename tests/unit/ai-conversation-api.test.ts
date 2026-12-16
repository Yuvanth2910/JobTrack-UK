import {
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";

vi.mock("server-only", () => ({}));

const mocks = vi.hoisted(() => ({
  createClient: vi.fn(),
  getUser: vi.fn(),
  createAdminClient: vi.fn(),
  from: vi.fn(),
  update: vi.fn(),
  delete: vi.fn(),
  eq: vi.fn(),
  select: vi.fn(),
  maybeSingle: vi.fn(),
}));

vi.mock("@/lib/supabase/server", () => ({
  createClient: mocks.createClient,
}));

vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: mocks.createAdminClient,
}));

import {
  PATCH,
  DELETE,
} from "@/app/api/ai/conversations/[id]/route";

const userId =
  "123e4567-e89b-42d3-a456-426614174000";

const conversationId =
  "bcdf9409-3e42-4ab6-8362-c017d8bae592";

const origin = "http://localhost:3000";

const endpoint =
  origin + "/api/ai/conversations/" + conversationId;

const conversation = {
  id: conversationId,
  title: "Updated conversation",
  created_at: "2026-12-15T08:00:00Z",
  updated_at: "2026-12-15T08:00:00Z",
};

function context(id = conversationId) {
  return {
    params: Promise.resolve({ id }),
  };
}

function renameRequest(
  body: unknown = { title: "Updated conversation" },
  headers: Record<string, string> = {}
) {
  return new Request(endpoint, {
    method: "PATCH",
    headers: {
      Origin: origin,
      "Content-Type": "application/json",
      ...headers,
    },
    body: JSON.stringify(body),
  });
}

function deleteRequest(
  headers: Record<string, string> = {}
) {
  return new Request(endpoint, {
    method: "DELETE",
    headers: {
      Origin: origin,
      ...headers,
    },
  });
}

beforeEach(() => {
  vi.resetAllMocks();

  mocks.createClient.mockResolvedValue({
    auth: {
      getUser: mocks.getUser,
    },
  });

  mocks.getUser.mockResolvedValue({
    data: {
      user: { id: userId },
    },
    error: null,
  });

  const query = {
    update: mocks.update,
    delete: mocks.delete,
    eq: mocks.eq,
    select: mocks.select,
    maybeSingle: mocks.maybeSingle,
  };

  mocks.createAdminClient.mockReturnValue({
    from: mocks.from,
  });

  mocks.from.mockReturnValue(query);
  mocks.update.mockReturnValue(query);
  mocks.delete.mockReturnValue(query);
  mocks.eq.mockReturnValue(query);
  mocks.select.mockReturnValue(query);

  mocks.maybeSingle.mockResolvedValue({
    data: conversation,
    error: null,
  });
});

describe("Conversation mutation security", () => {
  const operations = [
    {
      name: "PATCH",
      handler: PATCH,
      request: renameRequest,
    },
    {
      name: "DELETE",
      handler: DELETE,
      request: () => deleteRequest(),
    },
  ];

  for (const operation of operations) {
    describe(operation.name, () => {
      it("rejects unauthenticated users", async () => {
        mocks.getUser.mockResolvedValue({
          data: { user: null },
          error: null,
        });

        const response = await operation.handler(
          operation.request(),
          context()
        );

        expect(response.status).toBe(401);
        expect(mocks.createAdminClient)
          .not.toHaveBeenCalled();
      });

      it("rejects authentication errors", async () => {
        mocks.getUser.mockResolvedValue({
          data: { user: null },
          error: { message: "Invalid session" },
        });

        const response = await operation.handler(
          operation.request(),
          context()
        );

        expect(response.status).toBe(401);
        expect(mocks.createAdminClient)
          .not.toHaveBeenCalled();
      });

      it("rejects cross-origin requests", async () => {
        const request = operation.request();

        request.headers.set(
          "Origin",
          "https://untrusted.example"
        );

        const response = await operation.handler(
          request,
          context()
        );

        expect(response.status).toBe(403);
        expect(mocks.getUser).not.toHaveBeenCalled();
        expect(mocks.createAdminClient)
          .not.toHaveBeenCalled();
      });

      it("rejects missing origin headers", async () => {
        const request = operation.request();
        request.headers.delete("Origin");

        const response = await operation.handler(
          request,
          context()
        );

        expect(response.status).toBe(403);
        expect(mocks.createAdminClient)
          .not.toHaveBeenCalled();
      });

      it("rejects invalid conversation IDs", async () => {
        const response = await operation.handler(
          operation.request(),
          context("invalid-id")
        );

        expect(response.status).toBe(400);
        expect(mocks.createAdminClient)
          .not.toHaveBeenCalled();
      });

      it("restricts mutations to the verified owner", async () => {
        await operation.handler(
          operation.request(),
          context()
        );

        expect(mocks.from)
          .toHaveBeenCalledWith("ai_conversations");

        expect(mocks.eq)
          .toHaveBeenCalledWith("id", conversationId);

        expect(mocks.eq)
          .toHaveBeenCalledWith("user_id", userId);
      });

      it("returns 404 for missing or foreign conversations", async () => {
        mocks.maybeSingle.mockResolvedValue({
          data: null,
          error: null,
        });

        const response = await operation.handler(
          operation.request(),
          context()
        );

        expect(response.status).toBe(404);

        expect(await response.json()).toEqual({
          success: false,
          message: "Conversation not found.",
        });
      });

      it("hides database error details", async () => {
        mocks.maybeSingle.mockResolvedValue({
          data: null,
          error: {
            message: "Private database error: test-secret",
          },
        });

        const response = await operation.handler(
          operation.request(),
          context()
        );

        expect(response.status).toBe(500);
        expect(await response.text())
          .not.toContain("test-secret");
      });

      it("handles unexpected exceptions", async () => {
        mocks.createAdminClient.mockImplementation(() => {
          throw new Error("Private credential: test-secret");
        });

        const response = await operation.handler(
          operation.request(),
          context()
        );

        expect(response.status).toBe(500);
        expect(await response.text())
          .not.toContain("test-secret");
      });

      it("prevents caching of successful responses", async () => {
        const response = await operation.handler(
          operation.request(),
          context()
        );

        expect(response.status).toBe(200);

        expect(response.headers.get("cache-control"))
          .toBe("private, no-store");
      });

      it("prevents caching of error responses", async () => {
        const response = await operation.handler(
          operation.request(),
          context("invalid-id")
        );

        expect(response.status).toBe(400);

        expect(response.headers.get("cache-control"))
          .toBe("private, no-store");
      });
    });
  }
});

describe("Conversation rename validation", () => {
  it.each(["", " ", "\n"])(
    "rejects blank titles",
    async (title) => {
      const response = await PATCH(
        renameRequest({ title }),
        context()
      );

      expect(response.status).toBe(400);
      expect(mocks.update).not.toHaveBeenCalled();
    }
  );

  it("rejects titles longer than 150 characters", async () => {
    const response = await PATCH(
      renameRequest({ title: "a".repeat(151) }),
      context()
    );

    expect(response.status).toBe(400);
    expect(mocks.update).not.toHaveBeenCalled();
  });

  it("rejects missing titles", async () => {
    const response = await PATCH(
      renameRequest({}),
      context()
    );

    expect(response.status).toBe(400);
    expect(mocks.update).not.toHaveBeenCalled();
  });

  it("rejects non-string titles", async () => {
    const response = await PATCH(
      renameRequest({ title: 123 }),
      context()
    );

    expect(response.status).toBe(400);
    expect(mocks.update).not.toHaveBeenCalled();
  });

  it("rejects injected user IDs", async () => {
    const response = await PATCH(
      renameRequest({
        title: "Updated conversation",
        userId: "another-user",
      }),
      context()
    );

    expect(response.status).toBe(400);
    expect(mocks.update).not.toHaveBeenCalled();
  });

  it("rejects unexpected fields", async () => {
    const response = await PATCH(
      renameRequest({
        title: "Updated conversation",
        id: conversationId,
      }),
      context()
    );

    expect(response.status).toBe(400);
    expect(mocks.update).not.toHaveBeenCalled();
  });

  it("rejects unsupported content types", async () => {
    const response = await PATCH(
      renameRequest(
        { title: "Updated conversation" },
        { "Content-Type": "text/plain" }
      ),
      context()
    );

    expect(response.status).toBe(415);
    expect(mocks.update).not.toHaveBeenCalled();
  });

  it("rejects malformed JSON", async () => {
    const response = await PATCH(
      new Request(endpoint, {
        method: "PATCH",
        headers: {
          Origin: origin,
          "Content-Type": "application/json",
        },
        body: "{invalid-json",
      }),
      context()
    );

    expect(response.status).toBe(400);
    expect(mocks.update).not.toHaveBeenCalled();
  });

  it("rejects missing request bodies", async () => {
    const response = await PATCH(
      new Request(endpoint, {
        method: "PATCH",
        headers: {
          Origin: origin,
          "Content-Type": "application/json",
        },
      }),
      context()
    );

    expect(response.status).toBe(400);
    expect(mocks.update).not.toHaveBeenCalled();
  });

  it("rejects oversized request bodies", async () => {
    const response = await PATCH(
      renameRequest({ title: "a".repeat(5000) }),
      context()
    );

    expect(response.status).toBe(400);
    expect(mocks.update).not.toHaveBeenCalled();
  });

  it("trims titles before updating", async () => {
    const response = await PATCH(
      renameRequest({
        title: "  Updated conversation  ",
      }),
      context()
    );

    expect(response.status).toBe(200);

    expect(mocks.update).toHaveBeenCalledWith({
      title: "Updated conversation",
    });
  });

  it("accepts titles of exactly 150 characters", async () => {
    const title = "a".repeat(150);

    const response = await PATCH(
      renameRequest({ title }),
      context()
    );

    expect(response.status).toBe(200);

    expect(mocks.update).toHaveBeenCalledWith({
      title,
    });
  });

  it("returns the updated conversation", async () => {
    const response = await PATCH(
      renameRequest(),
      context()
    );

    expect(response.status).toBe(200);

    expect(await response.json()).toEqual({
      success: true,
      conversation,
    });

    expect(mocks.delete).not.toHaveBeenCalled();
  });
});

describe("Conversation deletion", () => {
  it("returns the deleted conversation ID", async () => {
    mocks.maybeSingle.mockResolvedValue({
      data: { id: conversationId },
      error: null,
    });

    const response = await DELETE(
      deleteRequest(),
      context()
    );

    expect(response.status).toBe(200);

    expect(await response.json()).toEqual({
      success: true,
      conversationId,
    });

    expect(mocks.delete).toHaveBeenCalledOnce();
    expect(mocks.update).not.toHaveBeenCalled();
  });
});
