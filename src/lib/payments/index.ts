import { assertSafePaymentConfig, config } from "../config";
import type { PaymentProvider } from "./provider";
import { simulatorProvider } from "./simulator";
import { stripeProvider } from "./stripe";

let cached: PaymentProvider | undefined;
export function paymentProvider(): PaymentProvider {
  assertSafePaymentConfig();
  if (!cached) cached = config.paymentProvider === "stripe" ? stripeProvider() : simulatorProvider();
  return cached;
}
export function isSandbox() {
  return config.paymentProvider === "simulator" || config.stripe.secretKey.startsWith("sk_test_");
}
export * from "./provider";
