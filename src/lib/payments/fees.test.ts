import assert from "node:assert/strict";
import { test } from "node:test";
import { cancellationRefund, hourlyRateError, isLateChange, priceLesson, payoutReleaseAt } from "./fees";

test("prices a one hour lesson with fee and commission", () => {
  const price = priceLesson(100, 60);
  assert.deepEqual(price, {
    lessonAmount: 10000,
    serviceFee: 300,
    totalAmount: 10300,
    commission: 1500,
    tutorAmount: 8500,
  });
});

test("service fee never drops below GH₵2 and durations scale", () => {
  const price = priceLesson(20, 30);
  assert.equal(price.lessonAmount, 1000);
  assert.equal(price.serviceFee, 200);
  assert.equal(price.totalAmount, 1200);
  assert.equal(price.commission + price.tutorAmount, price.lessonAmount);
});

test("odd rates stay in whole pesewas", () => {
  const price = priceLesson(33.33, 45);
  for (const value of Object.values(price)) assert.ok(Number.isInteger(value));
  assert.equal(price.commission + price.tutorAmount, price.lessonAmount);
});

test("hourly rate limits", () => {
  assert.equal(hourlyRateError(0), null);
  assert.equal(hourlyRateError(50), null);
  assert.ok(hourlyRateError(5));
  assert.ok(hourlyRateError(5000));
  assert.ok(hourlyRateError(10.555));
});

const now = new Date("2026-12-20T10:00:00Z");
const payment = { lessonAmount: 10000, totalAmount: 10300, tutorAmount: 8500 };
const at = (iso: string) => ({ ...payment, scheduledAt: new Date(iso) });

test("either side cancelling 3h+ ahead: full refund, no penalty", () => {
  for (const cancelledBy of ["tutor", "student"] as const) {
    const r = cancellationRefund({ payment: at("2026-12-20T13:00:00Z"), cancelledBy, now });
    assert.equal(r.refundAmount, 10300);
    assert.equal(r.tutorAmount, 0);
    assert.equal(r.tutorPenalty, 0);
  }
});

test("late tutor cancel: student gets everything, tutor loses 25% of their share", () => {
  const r = cancellationRefund({ payment: at("2026-12-20T12:00:00Z"), cancelledBy: "tutor", now });
  assert.equal(r.refundAmount, 10300);
  assert.equal(r.tutorAmount, 0);
  assert.equal(r.tutorPenalty, 2125);
});

test("late student cancel: 75% of the lesson back, tutor keeps 25% of their share", () => {
  const r = cancellationRefund({ payment: at("2026-12-20T12:59:00Z"), cancelledBy: "student", now });
  assert.equal(r.refundAmount, 7500);
  assert.equal(r.tutorAmount, 2125);
  assert.equal(r.tutorPenalty, 0);
});

test("no refund after the class started, and never more than what is left", () => {
  const r = cancellationRefund({ payment: at("2026-12-20T09:30:00Z"), cancelledBy: "student", now });
  assert.equal(r.refundAmount, 0);
  assert.equal(r.tutorAmount, 8500);
  const t = cancellationRefund({ payment: { ...at("2026-12-21T09:30:00Z"), refundAmount: 10000 }, cancelledBy: "tutor", now });
  assert.equal(t.refundAmount, 300);
});

test("late window is 3 hours", () => {
  assert.equal(isLateChange(new Date("2026-12-20T13:00:00Z"), now), false);
  assert.equal(isLateChange(new Date("2026-12-20T12:59:00Z"), now), true);
});

test("payout is released a day after the class ends", () => {
  const at = payoutReleaseAt(new Date("2026-12-20T10:00:00Z"), 60);
  assert.equal(at.toISOString(), "2026-12-21T11:00:00.000Z");
});

test("a group class price is split between members, rounded up", async () => {
  const { groupShareAmount, priceGroupShare, groupPriceError } = await import("./fees");
  assert.equal(groupShareAmount(20000, 4), 5000);
  assert.equal(groupShareAmount(10000, 3), 3334);
  assert.equal(groupShareAmount(10000, 0), 10000);
  assert.deepEqual(priceGroupShare(5000), {
    lessonAmount: 5000,
    serviceFee: 200,
    totalAmount: 5200,
    commission: 750,
    tutorAmount: 4250,
  });
  assert.equal(groupPriceError(0), null);
  assert.match(groupPriceError(5) ?? "", /lowest/);
  assert.equal(groupPriceError(150), null);
  assert.match(groupPriceError(12.345) ?? "", /decimal/);
});
