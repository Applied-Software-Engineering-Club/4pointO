import { describe, expect, it } from "vitest";
import { isPushEndpoint } from "./endpoint";

describe("isPushEndpoint", () => {
  it("accepts Chrome, Firefox, Safari, and older Edge push URLs", () => {
    expect(isPushEndpoint("https://fcm.googleapis.com/fcm/send/abc")).toBe(true);
    expect(isPushEndpoint("https://updates.push.services.mozilla.com/wpush/v2/abc")).toBe(true);
    expect(isPushEndpoint("https://web.push.apple.com/abc")).toBe(true);
    expect(isPushEndpoint("https://db5.notify.windows.com/w/?token=abc")).toBe(true);
  });

  it("rejects other https hosts, local addresses, and odd URL shapes", () => {
    for (const endpoint of [
      "https://example.com/push",
      "https://attacker.example/collect",
      "https://127.0.0.1/push",
      "https://localhost/push",
      "https://fcm.googleapis.com.evil.example/fcm/send/abc",
      "http://fcm.googleapis.com/fcm/send/abc",
      "https://user:pass@fcm.googleapis.com/fcm/send/abc",
      "https://fcm.googleapis.com:444/fcm/send/abc",
      "not a url",
    ]) {
      expect(isPushEndpoint(endpoint), endpoint).toBe(false);
    }
  });
});
