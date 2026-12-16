import { createHmac, randomBytes, timingSafeEqual } from "crypto";

const API = "https://api.paystack.co";

export class PaystackError extends Error {
  constructor(message: string, readonly status?: number) {
    super(message);
    this.name = "PaystackError";
  }
}

function secretKey() {
  return process.env.PAYSTACK_SECRET_KEY?.trim() || "";
}

/** Payments switch on only once the owner adds a Paystack secret key. */
export function paymentsEnabled() {
  return secretKey().startsWith("sk_");
}

export function newPaymentReference() {
  return `ztl-${Date.now().toString(36)}-${randomBytes(6).toString("hex")}`;
}

async function call<T>(path: string, init: { method: "GET" | "POST"; body?: unknown }): Promise<T> {
  const key = secretKey();
  if (!key) throw new PaystackError("Payments are not set up yet");
  const res = await fetch(`${API}${path}`, {
    method: init.method,
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
    cache: "no-store",
  });
  const json = (await res.json().catch(() => null)) as { status?: boolean; message?: string; data?: T } | null;
  if (!res.ok || !json?.status) {
    throw new PaystackError(json?.message || `Paystack request failed (${res.status})`, res.status);
  }
  return json.data as T;
}

export async function initializeTransaction(params: {
  email: string;
  amount: number;
  reference: string;
  callbackUrl: string;
  metadata: Record<string, unknown>;
}) {
  return call<{ authorization_url: string; access_code: string; reference: string }>(
    "/transaction/initialize",
    {
      method: "POST",
      body: {
        email: params.email,
        amount: String(params.amount),
        currency: "GHS",
        reference: params.reference,
        callback_url: params.callbackUrl,
        channels: ["card", "mobile_money", "bank", "bank_transfer"],
        metadata: JSON.stringify(params.metadata),
      },
    }
  );
}

export type PaystackTransaction = {
  id: number;
  status: string;
  reference: string;
  amount: number;
  currency: string;
  channel?: string;
  gateway_response?: string;
  paid_at?: string | null;
};

export async function verifyTransaction(reference: string) {
  return call<PaystackTransaction>(`/transaction/verify/${encodeURIComponent(reference)}`, {
    method: "GET",
  });
}

export async function createRefund(params: { reference: string; amount: number; note: string }) {
  return call<{ status?: string }>("/refund", {
    method: "POST",
    body: {
      transaction: params.reference,
      amount: params.amount,
      merchant_note: params.note.slice(0, 200),
      customer_note: params.note.slice(0, 200),
    },
  });
}

function safeEqualHex(a: string, b: string) {
  const left = Buffer.from(a, "utf8");
  const right = Buffer.from(b, "utf8");
  return left.length === right.length && timingSafeEqual(left, right);
}

/**
 * Check a webhook really came from Paystack.
 * New scheme: `Paystack-Signature: t=<unix>,v1=<keyId>:<hex>` signed with the
 * webhook signing secret (whsec_...) over `${t}.${rawBody}`.
 * Legacy scheme: `X-Paystack-Signature` = HMAC-SHA512(rawBody, secret key).
 */
export function verifyWebhookSignature(params: {
  rawBody: string;
  signature: string | null;
  legacySignature: string | null;
  webhookSecret?: string;
  secretKey?: string;
  nowSeconds?: number;
}) {
  const webhookSecret = params.webhookSecret ?? process.env.PAYSTACK_WEBHOOK_SECRET?.trim() ?? "";
  const key = params.secretKey ?? secretKey();

  if (params.signature && webhookSecret) {
    const parts = params.signature.split(",").map((part) => part.trim());
    const t = parts.find((part) => part.startsWith("t="))?.slice(2);
    const sigs = parts
      .filter((part) => part.startsWith("v1="))
      .map((part) => part.slice(3).split(":").pop() ?? "");
    const now = params.nowSeconds ?? Math.floor(Date.now() / 1000);
    if (t && /^\d+$/.test(t) && Math.abs(now - Number(t)) <= 300 && sigs.length > 0) {
      const expected = createHmac("sha512", webhookSecret).update(`${t}.${params.rawBody}`).digest("hex");
      if (sigs.some((sig) => safeEqualHex(sig.toLowerCase(), expected))) return true;
    }
  }

  if (params.legacySignature && key) {
    const expected = createHmac("sha512", key).update(params.rawBody).digest("hex");
    if (safeEqualHex(params.legacySignature.trim().toLowerCase(), expected)) return true;
  }
  return false;
}
