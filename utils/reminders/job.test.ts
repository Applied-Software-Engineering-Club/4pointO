import { readFile } from "node:fs/promises";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const rpc = vi.fn();
const createClient = vi.fn();
const sendNotification = vi.fn();
vi.mock("server-only", () => ({}));
vi.mock("@supabase/supabase-js", () => ({
  createClient: (url: string, key: string, options: object) => {
    createClient(url, key, options);
    return { rpc };
  },
}));
vi.mock("web-push", () => ({
  sendNotification: (...args: unknown[]) => sendNotification(...args),
  setVapidDetails: () => {},
  WebPushError: class extends Error { statusCode = 0; },
}));

const { runReminderJob } = await import("./job");

const row = (id: string, tasks: { title: string; course: string | null; due: string }[], endpoint = `https://fcm.googleapis.com/fcm/send/${id}`) => ({ id, endpoint, p256dh: "p", auth: "a", tasks });
const call = () => runReminderJob(new Request("https://4pointo.test/api/reminders/evening", { headers: { authorization: "Bearer job-secret" } }), "evening");

beforeEach(() => {
  vi.stubEnv("CRON_SECRET", "job-secret");
  vi.stubEnv("VAPID_PRIVATE_KEY", "private");
  vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "service-role");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://project.supabase.co");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "anon");
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-08T03:00:00Z")); // 7 PM on Monday Dec 7 in San Jose.
  rpc.mockReset();
  createClient.mockClear();
  sendNotification.mockReset();
});
afterEach(() => { vi.useRealTimers(); vi.unstubAllEnvs(); });

describe("the evening reminder job", () => {
  it("sends what's due tomorrow by the Pacific date, and marks only the evening sent", async () => {
    rpc.mockResolvedValueOnce({ data: [row("busy", [{ title: "Lab 4", course: "CS 147", due: "2026-12-08" }]), row("clear", [])], error: null })
      .mockResolvedValueOnce({ error: null });
    const response = await call();
    expect(await response.json()).toEqual({ today: "2026-12-07", sent: 1, quiet: 1, gone: 0, failed: 0 });
    expect(createClient).toHaveBeenCalledWith("https://project.supabase.co", "service-role", { auth: { persistSession: false, autoRefreshToken: false } });
    expect(rpc).toHaveBeenNthCalledWith(1, "evening_reminders_due", { job_key: "job-secret", today: "2026-12-07" });
    expect(rpc).toHaveBeenNthCalledWith(2, "evening_reminders_sent", { job_key: "job-secret", today: "2026-12-07", sent: expect.arrayContaining(["busy", "clear"]), gone: [] });
    expect(sendNotification).toHaveBeenCalledTimes(1);
    expect(JSON.parse(sendNotification.mock.calls[0][1])).toEqual({ title: "1 due tomorrow", body: "Lab 4 (CS 147).", url: "/", tag: "evening" });
  });

  it("turns away a call without the job's secret", async () => {
    vi.stubEnv("CRON_SECRET", "another-secret");
    expect((await call()).status).toBe(401);
    expect(rpc).not.toHaveBeenCalled();
  });

  it("does not run without the service role key", async () => {
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "");
    expect((await call()).status).toBe(503);
    expect(createClient).not.toHaveBeenCalled();
    expect(rpc).not.toHaveBeenCalled();
  });

  it("does not POST to a stored endpoint that is not a browser push service", async () => {
    rpc.mockResolvedValueOnce({ data: [row("ssrf", [{ title: "Lab 4", course: "CS 147", due: "2026-12-08" }], "https://attacker.example/collect")], error: null })
      .mockResolvedValueOnce({ error: null });
    const response = await call();
    expect(await response.json()).toEqual({ today: "2026-12-07", sent: 0, quiet: 0, gone: 1, failed: 0 });
    expect(sendNotification).not.toHaveBeenCalled();
    expect(rpc).toHaveBeenNthCalledWith(2, "evening_reminders_sent", { job_key: "job-secret", today: "2026-12-07", sent: [], gone: ["ssrf"] });
  });
});

describe("reminder job database grants", () => {
  it("lets only the service role run the reminder functions", async () => {
    const sql = await readFile(new URL("../../supabase/migrations/20261231230000_reminder_job_service_role.sql", import.meta.url), "utf8");
    for (const name of ["reminders_due(text, date)", "reminders_sent(text, date, uuid[], uuid[])", "evening_reminders_due(text, date)", "evening_reminders_sent(text, date, uuid[], uuid[])"]) {
      expect(sql).toContain(`revoke all on function public.${name} from public, anon, authenticated;`);
      expect(sql).toContain(`grant execute on function public.${name} to service_role;`);
    }
    expect(sql).not.toMatch(/grant execute on function public\.(evening_)?reminders_(due|sent).* to (anon|authenticated)/);
  });
});

describe("push endpoint allowlist", () => {
  it("keeps only real browser push hosts in the database", async () => {
    const sql = await readFile(new URL("../../supabase/migrations/20270101010000_push_endpoint_allowlist.sql", import.meta.url), "utf8");
    expect(sql).toContain("fcm\\.googleapis\\.com");
    expect(sql).toContain("updates\\.push\\.services\\.mozilla\\.com");
    expect(sql).toContain("push\\.apple\\.com");
    expect(sql).toContain("notify\\.windows\\.com");
    expect(sql).toContain('add constraint "push-subscriptions_endpoint_check"');
    expect(sql).toContain('delete from public."push-subscriptions"');
  });
});
