import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const projectFile = (...parts: string[]) => join(process.cwd(), ...parts);

describe("checkout payment integration", () => {
  const routePath = projectFile(
    "src",
    "app",
    "api",
    "payment",
    "create-embedded-link",
    "route.ts"
  );
  const checkoutPagePath = projectFile("src", "app", "checkin", "page.tsx");
  const completeCheckoutRoutePath = projectFile(
    "src",
    "app",
    "api",
    "checkin",
    "[id]",
    "checkout",
    "route.ts"
  );

  it("provides a same-origin endpoint for creating PayOS checkout links", () => {
    expect(existsSync(routePath)).toBe(true);

    const pageSource = readFileSync(checkoutPagePath, "utf8");
    expect(pageSource).toContain(
      'fetch("/api/payment/create-embedded-link"'
    );
    expect(pageSource).not.toContain(
      'fetch("http://localhost:5000/api/payment/create-embedded-link"'
    );
  });

  it("protects the endpoint and calls the official PayOS payment-request API", () => {
    const routeSource = existsSync(routePath) ? readFileSync(routePath, "utf8") : "";

    expect(routeSource).toContain("getCurrentUser");
    expect(routeSource).toContain('process.env.PAYOS_CLIENT_ID');
    expect(routeSource).toContain('process.env.PAYOS_API_KEY');
    expect(routeSource).toContain('process.env.PAYOS_CHECKSUM_KEY');
    expect(routeSource).toContain(
      'https://api-merchant.payos.vn/v2/payment-requests'
    );
    expect(routeSource).toContain('createHmac("sha256"');
  });

  it("keeps checkout totals in VND and records the pending transaction", () => {
    const routeSource = existsSync(routePath) ? readFileSync(routePath, "utf8") : "";

    expect(routeSource).toMatch(/amountInVnd\s*=\s*Math\.round\(Number\(totalPrice\)\)/);
    expect(routeSource).not.toContain("* 26320");
    expect(routeSource).toContain('.from("payments")');
    expect(routeSource).toContain('status: "PENDING"');
    expect(routeSource).toContain("transaction_ref: orderCode.toString()");
  });

  it("completes the existing PayOS transaction instead of inserting a duplicate", () => {
    const pageSource = readFileSync(checkoutPagePath, "utf8");
    const completeRouteSource = readFileSync(completeCheckoutRoutePath, "utf8");

    expect(pageSource).toContain(
      "checkoutTransactionRef = payosOrderCode.toString()"
    );
    expect(pageSource).toContain("transaction_ref: checkoutTransactionRef");
    expect(completeRouteSource).toContain('.update({ status: "COMPLETED" })');
    expect(completeRouteSource).toContain('.eq("transaction_ref", transaction_ref)');
    expect(completeRouteSource).toContain("if (!completedPendingPayment)");
  });

  it("verifies a transfer with PayOS on the server before completing checkout", () => {
    const completeRouteSource = readFileSync(completeCheckoutRoutePath, "utf8");

    expect(completeRouteSource).toContain(
      "https://api-merchant.payos.vn/v2/payment-requests/${transaction_ref}"
    );
    expect(completeRouteSource).toContain('payOSData.data.status !== "PAID"');
    expect(completeRouteSource).toContain(
      "Number(payOSData.data.amountPaid) < Number(amount)"
    );
    expect(completeRouteSource).toContain(
      'return NextResponse.json({ error: "Payment has not been completed" }'
    );
  });
});
