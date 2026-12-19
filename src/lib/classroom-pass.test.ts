import assert from "node:assert/strict";
import test from "node:test";

process.env.AUTH_SECRET = "test-secret-for-class-pass-0123456789";

test("a class pass works only for its room, unchanged and before it expires", async () => {
  const { signClassPass, verifyClassPass } = await import("./classroom-pass");
  const now = Date.now();
  const token = signClassPass({ roomId: "room-a", userId: "tutor-1", role: "TUTOR", name: "Felix" }, now);
  assert.ok(token);
  assert.equal(verifyClassPass(token, "room-a", now)?.userId, "tutor-1");
  assert.equal(verifyClassPass(token, "room-b", now), null);
  assert.equal(verifyClassPass(token, "room-a", now + 13 * 60 * 60 * 1000), null);
  const [body, mac] = token!.split(".");
  const forged = Buffer.from(JSON.stringify({ roomId: "room-a", userId: "admin", role: "ADMIN", name: null, exp: now + 1e6 })).toString("base64url");
  assert.equal(verifyClassPass(`${forged}.${mac}`, "room-a", now), null);
  assert.equal(verifyClassPass(`${body}.x${mac.slice(1)}`, "room-a", now), null);
  assert.equal(verifyClassPass(null, "room-a", now), null);
});
