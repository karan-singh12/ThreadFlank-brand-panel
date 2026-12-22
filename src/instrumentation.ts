import * as Sentry from "@sentry/nextjs";
import { sentryOptions } from "./lib/sentry-options";

// Server and Edge runtimes; the package picks the right SDK for each
export function register() {
  if (sentryOptions.enabled) Sentry.init(sentryOptions);
}

export const onRequestError = Sentry.captureRequestError;
