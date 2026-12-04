import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const readSource = (...parts: string[]) =>
  readFileSync(join(process.cwd(), "src", ...parts), "utf8");

describe("notification event wiring", () => {
  it("notifies the booking owner after confirmation and cancellation", () => {
    const confirm = readSource(
      "app",
      "api",
      "bookings",
      "[id]",
      "confirm",
      "route.ts"
    );
    const cancel = readSource(
      "app",
      "api",
      "bookings",
      "[id]",
      "cancel",
      "route.ts"
    );

    expect(confirm).toContain("createNotification");
    expect(confirm).toContain("NOTIFICATION_CONTENT.BOOKING_CONFIRMED");
    expect(confirm).toContain("NOTIFICATION_CONTENT.PAYMENT_COMPLETED");
    expect(cancel).toContain("createNotification");
    expect(cancel).toContain("NOTIFICATION_CONTENT.BOOKING_CANCELLED");
  });

  it("notifies active front-desk staff about checkout requests", () => {
    const checkoutRequest = readSource(
      "app",
      "api",
      "bookings",
      "[id]",
      "request-checkout",
      "route.ts"
    );

    expect(checkoutRequest).toContain("createNotificationsForRoles");
    expect(checkoutRequest).toContain("NOTIFICATION_CONTENT.CHECKOUT_REQUESTED");
    expect(checkoutRequest).toContain('"RECEPTIONIST"');
  });

  it("notifies the booking owner when staff completes a payment", () => {
    const adminPayments = readSource(
      "app",
      "api",
      "admin",
      "payments",
      "route.ts"
    );
    const checkoutPayment = readSource(
      "app",
      "api",
      "checkin",
      "[id]",
      "checkout",
      "route.ts"
    );
    const payosWebhook = readSource(
      "app",
      "api",
      "mock-payos-webhook",
      "route.ts"
    );

    expect(adminPayments).toContain("NOTIFICATION_CONTENT.PAYMENT_COMPLETED");
    expect(adminPayments).toContain('payment.status !== "COMPLETED"');
    expect(checkoutPayment).toContain("NOTIFICATION_CONTENT.PAYMENT_COMPLETED");
    expect(payosWebhook).toContain("NOTIFICATION_CONTENT.PAYMENT_COMPLETED");
    expect(payosWebhook).toMatch(/paymentWasCompleted[\s\S]*createNotification/);
  });

  it("notifies the related booking owner about service-order status", () => {
    const orders = readSource("app", "api", "orders", "[id]", "route.ts");

    expect(orders).toContain("createNotification");
    expect(orders).toContain("ORDER_${status}");
    expect(orders).toMatch(/booking[\s\S]*user_id/);
    expect(orders).toContain("existingOrder.status !== status");
  });
});
