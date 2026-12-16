import assert from "node:assert/strict";
import { createHmac } from "crypto";
import { test } from "node:test";
import { newPaymentReference, verifyWebhookSignature } from "./paystack";

const body = JSON.stringify({ event: "charge.success", data: { reference: "ztl-1" } });

test("accepts the new signed header and rejects tampering or old timestamps", () => {
  const secret = "whsec_test";
  const t = 1_800_000_000;
  const sig = createHmac("sha512", secret).update(`${t}.${body}`).digest("hex");
  const header = `t=${t},v1=whk_abc:${sig}`;
  assert.equal(verifyWebhookSignature({ rawBody: body, signature: header, legacySignature: null, webhookSecret: secret, secretKey: "", nowSeconds: t + 10 }), true);
  assert.equal(verifyWebhookSignature({ rawBody: body + " ", signature: header, legacySignature: null, webhookSecret: secret, secretKey: "", nowSeconds: t + 10 }), false);
  assert.equal(verifyWebhookSignature({ rawBody: body, signature: header, legacySignature: null, webhookSecret: secret, secretKey: "", nowSeconds: t + 1000 }), false);
});

test("accepts the legacy header signed with the secret key", () => {
  const key = "sk_test_abc";
  const sig = createHmac("sha512", key).update(body).digest("hex");
  assert.equal(verifyWebhookSignature({ rawBody: body, signature: null, legacySignature: sig, webhookSecret: "", secretKey: key }), true);
  assert.equal(verifyWebhookSignature({ rawBody: body, signature: null, legacySignature: sig, webhookSecret: "", secretKey: "sk_test_other" }), false);
  assert.equal(verifyWebhookSignature({ rawBody: body, signature: null, legacySignature: null, webhookSecret: "", secretKey: key }), false);
});

test("references use only characters Paystack allows", () => {
  assert.match(newPaymentReference(), /^[A-Za-z0-9.=-]+$/);
});
