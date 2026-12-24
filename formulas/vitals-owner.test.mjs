import { test } from "node:test";
import assert from "node:assert/strict";
import { otherPageIgnored, anyBuffUp } from "./vitals-push.mjs";

test("a second page never makes the state flip, and takes over only when the owner reads nothing", () => {
  const owner = { sharing: true, id: "a", at: 1000, has: true };
  assert.equal(otherPageIgnored(owner, { id: "b", has: false }, 2000), true);
  assert.equal(otherPageIgnored(owner, { id: "b", has: true }, 2000), true);
  assert.equal(otherPageIgnored(owner, { id: "a", has: false }, 2000), false);
  assert.equal(otherPageIgnored(owner, { id: "b", has: false }, 7000), false);
  assert.equal(otherPageIgnored({ ...owner, has: false }, { id: "b", has: true }, 2000), false);
  assert.equal(otherPageIgnored({ ...owner, sharing: false }, { id: "b" }, 2000), false);
});
test("a buff list shows a running buff only when a status says so", () => {
  assert.equal(anyBuffUp([{ status: "not up · match 4%" }, { status: "off" }]), false);
  assert.equal(anyBuffUp([{ status: "not up" }, { status: "up · 1:20 left" }]), true);
  assert.equal(anyBuffUp(undefined), false);
});
