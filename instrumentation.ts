import { BatchLogRecordProcessor, LoggerProvider } from '@opentelemetry/sdk-logs';
import { OTLPLogExporter } from '@opentelemetry/exporter-logs-otlp-http';
import { resourceFromAttributes } from '@opentelemetry/resources';

const token = process.env.NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN?.trim();
const host = process.env.NEXT_PUBLIC_POSTHOG_HOST?.trim();

// This provider is intentionally isolated from the application's existing loggers.
// Only log records emitted through posthogLogProvider leave for PostHog.
export const posthogLogProvider =
  token && host
    ? new LoggerProvider({
        resource: resourceFromAttributes({
          'service.name': 'saas-starter'
        }),
        processors: [
          new BatchLogRecordProcessor({
            exporter: new OTLPLogExporter({
              url: `${host.replace(/\/+$/, '')}/i/v1/logs`,
              timeoutMillis: 2000,
              headers: {
                Authorization: `Bearer ${token}`,
                'Content-Type': 'application/json'
              }
            })
          })
        ]
      })
    : null;

let shutdownRegistered = false;

export function register() {
  if (process.env.NEXT_RUNTIME !== 'nodejs') {
    return;
  }

  if (!posthogLogProvider) {
    if (process.env.NODE_ENV !== 'production') {
      if (!token) {
        console.warn(
          'NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN variable required by PostHog is missing or un-configured, this causes events to be silently missed. This error stops appearing once NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN is configured'
        );
      }

      if (!host) {
        console.warn(
          'NEXT_PUBLIC_POSTHOG_HOST variable required by PostHog is missing or un-configured, this causes events to be silently missed. This error stops appearing once NEXT_PUBLIC_POSTHOG_HOST is configured'
        );
      }
    }
    return;
  }

  if (!shutdownRegistered) {
    shutdownRegistered = true;
    const shutdown = () => {
      void posthogLogProvider.shutdown().catch(() => {});
    };

    process.once('SIGTERM', shutdown);
    process.once('SIGINT', shutdown);
  }
}
