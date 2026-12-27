// Sentry settings shared by the browser, Node and Edge runtimes. Off without NEXT_PUBLIC_SENTRY_DSN.
// Pages and Drape requests carry selfies and garment photos as data URIs, so events keep no
// request body, token, cookie, user details or long string (stray base64)
const MAX_STRING = 2000;
const SECRET_HEADER = /^(authorization|cookie|set-cookie|x-api-key|x-widget-key|proxy-authorization)$/i;
const SECRET_QUERY = /(token|key|secret|signature|password|code)/i;

type AnyRecord = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

// Error messages and breadcrumbs quote their input, so free text is redacted too. The email rule
// needs a lettered domain ending, so "next@16.3.0" in a stack path survives
const REDACTIONS: [RegExp, string][] = [
  [/data:[\w.+-]+\/[\w.+-]+;base64,[A-Za-z0-9+/=]+/g, "[data-uri]"],
  [/eyJ[\w-]+\.[\w-]+\.[\w-]+/g, "[jwt]"],
  [/[\w.+-]+@(?:[\w-]+\.)+[A-Za-z]{2,}/g, "[email]"],
  [/((?:^|[?&])[\w-]*(?:token|key|secret|signature|password|code)[\w-]*=)[^&\s"']+/gi, "$1[redacted]"],
];

const redact = (text: string) => REDACTIONS.reduce((out, [pattern, to]) => out.replace(pattern, to), text);

function truncate(value: unknown, depth = 0): unknown {
  if (typeof value === "string") {
    const clean = redact(value);
    return clean.length > MAX_STRING ? `${clean.slice(0, MAX_STRING)}…[truncated]` : clean;
  }
  if (depth > 8 || value === null || typeof value !== "object") return value;
  if (Array.isArray(value)) return value.map((v) => truncate(v, depth + 1));
  const out: AnyRecord = {};
  for (const [k, v] of Object.entries(value)) out[k] = truncate(v, depth + 1);
  return out;
}

function scrubQuery(query: unknown): unknown {
  if (typeof query === "string") return query.split("&").filter((pair) => !SECRET_QUERY.test(pair.split("=")[0] ?? "")).join("&");
  if (query && typeof query === "object") return Object.fromEntries(Object.entries(query as AnyRecord).filter(([k]) => !SECRET_QUERY.test(k)));
  return query;
}

function scrubUrl(url: unknown): unknown {
  if (typeof url !== "string" || !url.includes("?")) return url;
  const [path, query] = url.split("?", 2);
  const kept = scrubQuery(query) as string;
  return kept ? `${path}?${kept}` : path;
}

export function scrubEvent<T>(event: T): T {
  const e = event as AnyRecord;
  if (e.request) {
    delete e.request.data;
    delete e.request.cookies;
    if (e.request.headers) e.request.headers = Object.fromEntries(Object.entries(e.request.headers).filter(([k]) => !SECRET_HEADER.test(k)));
    e.request.query_string = scrubQuery(e.request.query_string);
    e.request.url = scrubUrl(e.request.url);
  }
  delete e.user;
  if (Array.isArray(e.breadcrumbs)) {
    for (const b of e.breadcrumbs) if (b?.data?.url) b.data.url = scrubUrl(b.data.url);
  }
  return truncate(e) as T;
}

const dsn = process.env.NEXT_PUBLIC_SENTRY_DSN;

export const sentryOptions = {
  dsn,
  enabled: Boolean(dsn),
  environment: process.env.NEXT_PUBLIC_SENTRY_ENVIRONMENT || process.env.NODE_ENV,
  tracesSampleRate: 0.1,
  // Session replay stays off: it would record selfies and private looks
  replaysSessionSampleRate: 0,
  replaysOnErrorSampleRate: 0,
  dataCollection: {
    userInfo: false,
    cookies: false,
    httpHeaders: { request: { allow: ["user-agent", "content-type"] }, response: false },
    httpBodies: [],
    urlQueryParams: false,
    stackFrameVariables: false,
  },
  beforeSend: scrubEvent,
  // The SDK streams spans by default, and their url attributes keep the query string
  beforeSendSpan: scrubEvent,
  beforeBreadcrumb: (crumb: { category?: string }) => (crumb.category === "console" ? null : crumb),
};
