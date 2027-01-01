import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const upsert = vi.fn();
vi.mock("@/utils/supabase/server", () => ({
  createClient: async () => ({
    auth: { getUser: async () => ({ data: { user: { id: "student" } } }) },
    from: () => ({ upsert }),
  }),
}));

const { saveReminder } = await import("./actions");

const keys = { p256dh: "p256dh", auth: "auth" };

beforeEach(() => { upsert.mockReset(); upsert.mockResolvedValue({ error: null }); });
afterEach(() => { upsert.mockReset(); });

describe("saveReminder", () => {
  it("stores a Chrome push subscription", async () => {
    expect(await saveReminder({ endpoint: "https://fcm.googleapis.com/fcm/send/abc", keys })).toEqual({ ok: true });
    expect(upsert).toHaveBeenCalledWith(
      { user_id: "student", endpoint: "https://fcm.googleapis.com/fcm/send/abc", p256dh: "p256dh", auth: "auth" },
      { onConflict: "user_id,endpoint" },
    );
  });

  it("refuses an endpoint that is not a browser push service", async () => {
    expect(await saveReminder({ endpoint: "https://attacker.example/collect", keys })).toEqual({ ok: false, error: "This browser can't get reminders." });
    expect(upsert).not.toHaveBeenCalled();
  });
});
