import assert from "node:assert/strict";
import test from "node:test";
import { liveKitWebsocketUrl } from "./livekit-url";

test("keeps a cloud websocket URL", () => {
  assert.equal(
    liveKitWebsocketUrl("wss://ztl-example.livekit.cloud"),
    "wss://ztl-example.livekit.cloud"
  );
});

test("turns an https cloud URL into wss", () => {
  assert.equal(
    liveKitWebsocketUrl("https://ztl-example.livekit.cloud/"),
    "wss://ztl-example.livekit.cloud"
  );
});

test("adds wss when the host was saved without a scheme", () => {
  assert.equal(
    liveKitWebsocketUrl("ztl-example.livekit.cloud"),
    "wss://ztl-example.livekit.cloud"
  );
});

test("rejects empty, quoted, and non-url values", () => {
  assert.equal(liveKitWebsocketUrl(""), null);
  assert.equal(liveKitWebsocketUrl("undefined"), null);
  assert.equal(liveKitWebsocketUrl('""'), null);
  assert.equal(liveKitWebsocketUrl("wss://"), null);
  assert.equal(liveKitWebsocketUrl("eyJhbGciOiJIUzI1NiJ9.payload.sig"), null);
});
