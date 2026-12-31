import { describe, expect, it } from "vitest";
import { canPush } from "../../../../sync/src/permissions";
import { events } from "./index";
import { forcesEvents } from "./force";
import { orgSettingsEvents } from "./org-settings";

const restricted = [...Object.values(forcesEvents), ...Object.values(orgSettingsEvents)];
const operations = Object.values(events).filter(
  (event) => event !== events.uiSettingsUpdated &&
    !restricted.some(({ name }) => name === event.name)
);

describe("ASU-R05 to ASU-R07 sync permissions", () => {
  it("allows all operation events for members and admins", () => {
    expect(canPush("member", operations)).toBe(true);
    expect(canPush("admin", operations)).toBe(true);
  });

  it.each(restricted.map(({ name }) => name))("requires an admin for %s", (name) => {
    const batch = [events.operationCreated, { name }, events.squadStarted];
    expect(canPush("member", [{ name }])).toBe(false);
    expect(canPush("member", batch)).toBe(false);
    expect(canPush("admin", batch)).toBe(true);
  });

  it("fails closed for missing membership and unclassified events", () => {
    expect(canPush(null, operations)).toBe(false);
    expect(canPush("member", [{ name: "v2.NewEvent" }])).toBe(false);
    expect(canPush("admin", [{ name: "v2.NewEvent" }])).toBe(false);
  });
});
