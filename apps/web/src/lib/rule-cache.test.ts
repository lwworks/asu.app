import { DEFAULT_MONITORING_RULES as rules } from "@asu/shared";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ruleCache } from "./rule-cache";

const first = { id: "a", revision: 1, rules };
const next = { id: "b", revision: 2, rules: { ...rules, muteMinutes: 0 } };

function tabs() {
  const values = new Map<string, string>();
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => values.set(key, value),
    removeItem: (key: string) => values.delete(key),
  });
  return [ruleCache("test"), ruleCache("test")];
}

afterEach(() => vi.unstubAllGlobals());

describe("last verified rules", () => {
  it("uses the last confirmation across tabs and ignores a delayed older read", async () => {
    const [a, b] = tabs();
    expect(await a.refresh(async () => undefined)).toBeNull();
    await a.refresh(async () => first);
    const delayed = a.refresh(async () => {
      await b.refresh(async () => next);
      return first;
    });
    expect(await delayed).toEqual({ receipt: next, cached: true });
    expect(await a.refresh(async () => undefined)).toEqual({
      receipt: next,
      cached: true,
    });
    expect(b.cached()?.receipt).toEqual(next);
  });

  it("requests a separate receipt on submit even during a background read", async () => {
    const [a] = tabs();
    let resolve!: (receipt: typeof first) => void;
    const background = a.refresh(
      () =>
        new Promise<typeof first>((done) => {
          resolve = done;
        })
    );
    expect(await a.refresh(async () => next)).toEqual({
      receipt: next,
      cached: false,
    });
    resolve(first);
    await background;
    expect(a.cached()?.receipt).toEqual(next);
  });

  it("keeps the newest confirmation when storage is full and ignores delayed writes", async () => {
    const [a] = tabs();
    await a.refresh(async () => first);
    const write = localStorage.setItem;
    localStorage.setItem = () => {
      throw new Error("Quota exceeded");
    };
    await a.refresh(async () => next);
    const offline = await a.refresh(async () => undefined);
    expect(offline).toEqual({ receipt: next, cached: true });
    localStorage.setItem = write;
    expect(await a.refresh(async () => first)).toEqual(offline);
    expect(a.cached()?.receipt).toEqual(next);
    await a.refresh(async () => null);
    expect(a.cached()).toBeNull();
  });

  it("invalidates both tabs and outstanding requests after access is denied", async () => {
    const [a, b] = tabs();
    await a.refresh(async () => first);
    const delayed = a.refresh(async () => {
      await b.refresh(async () => null);
      return next;
    });
    expect(await delayed).toBeNull();
    expect(await a.refresh(async () => undefined)).toBeNull();
    expect(b.cached()).toBeNull();
    expect(await a.refresh(async () => next)).toEqual({
      receipt: next,
      cached: false,
    });
  });
});
