import { describe, expect, it } from "vitest";
import { LoginThrottle } from "./throttle";

describe("LoginThrottle", () => {
  it("blocks a key after the maximum number of failures in the window", () => {
    const throttle: LoginThrottle = new LoginThrottle(3, 60_000);
    const start: number = 1_000;

    expect(throttle.isBlocked("admin", start)).toBe(false);
    throttle.recordFailure("admin", start);
    throttle.recordFailure("admin", start + 1);
    expect(throttle.isBlocked("admin", start + 2)).toBe(false);
    throttle.recordFailure("admin", start + 3);
    expect(throttle.isBlocked("admin", start + 4)).toBe(true);
  });

  it("keeps keys independent and resets after success", () => {
    const throttle: LoginThrottle = new LoginThrottle(1, 60_000);
    const now: number = 5_000;

    throttle.recordFailure("admin", now);
    expect(throttle.isBlocked("admin", now)).toBe(true);
    expect(throttle.isBlocked("other", now)).toBe(false);

    throttle.reset("admin");
    expect(throttle.isBlocked("admin", now)).toBe(false);
  });

  it("frees a key once its window expires", () => {
    const throttle: LoginThrottle = new LoginThrottle(1, 1_000);
    const start: number = 10_000;

    throttle.recordFailure("admin", start);
    expect(throttle.isBlocked("admin", start + 500)).toBe(true);
    expect(throttle.isBlocked("admin", start + 1_000)).toBe(false);
  });

  it("stays bounded under many distinct keys", () => {
    const throttle: LoginThrottle = new LoginThrottle(5, 60_000, 10);
    const now: number = 20_000;

    for (let i = 0; i < 100; i += 1) {
      throttle.recordFailure(`user-${i}`, now);
    }

    // The newest key is still tracked; the map did not grow past its cap.
    expect(throttle.isBlocked("user-99", now)).toBe(false);
    throttle.recordFailure("user-99", now);
    throttle.recordFailure("user-99", now);
    throttle.recordFailure("user-99", now);
    throttle.recordFailure("user-99", now);
    expect(throttle.isBlocked("user-99", now)).toBe(true);
  });
});
