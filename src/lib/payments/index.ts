import { assertSafePaymentConfig, config } from "../config";
import type { PaymentProvider } from "./provider";
import { simulatorProvider } from "./simulator";
import { stripeProvider } from "./stripe";
import { dodoProvider } from "./dodo";

let cached: PaymentProvider | undefined;
export function paymentProvider(): PaymentProvider {
  assertSafePaymentConfig();
  if (!cached)
    cached =
      config.paymentProvider === "dodo" ? dodoProvider() : config.paymentProvider === "stripe" ? stripeProvider() : simulatorProvider();
  return cached;
}
export function isSandbox() {
  return (
    config.paymentProvider === "simulator" ||
    (config.paymentProvider === "stripe" && config.stripe.secretKey.startsWith("sk_test_")) ||
    (config.paymentProvider === "dodo" && config.dodo.mode === "test")
  );
}
/** Appeals need their own product on Dodo; other providers price them inline. */
export function appealAvailable() {
  return config.paymentProvider !== "dodo" || !!config.dodo.productAppeal;
}
export * from "./provider";
