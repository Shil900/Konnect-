// Simple in-memory sliding-window rate limiter -- no Redis/Upstash
// dependency, since this app runs as one long-lived Node process
// (server.ts) rather than serverless functions that'd each have their own
// isolated memory. That's exactly what makes an in-memory limiter viable
// here: one process means one shared Map, so counts are real and
// consistent across every request, not reset per-invocation like they'd
// be on a stateless serverless deploy (swap for Upstash/Redis if this
// ever moves to one).
//
// Deliberately NOT a general request-throttling middleware -- applied
// per-route, at the specific places an attacker would actually want to
// hammer: unauthenticated endpoints that send email or touch auth
// (register, 2FA verify/disable, the 2FA pre-check), where a missing
// limit is directly brute-forceable or abusable for spam.

type Bucket = { count: number; resetAt: number };
const buckets = new Map<string, Bucket>();

// Buckets are cheap but not free -- sweep expired ones periodically so a
// long-running process doesn't slowly accumulate one entry per distinct
// (key) forever.
setInterval(() => {
  const now = Date.now();
  for (const [key, bucket] of buckets) {
    if (bucket.resetAt < now) buckets.delete(key);
  }
}, 5 * 60 * 1000).unref?.();

export function rateLimit(key: string, limit: number, windowMs: number): { allowed: boolean; retryAfterMs: number } {
  const now = Date.now();
  const bucket = buckets.get(key);

  if (!bucket || bucket.resetAt < now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return { allowed: true, retryAfterMs: 0 };
  }

  if (bucket.count >= limit) {
    return { allowed: false, retryAfterMs: bucket.resetAt - now };
  }

  bucket.count += 1;
  return { allowed: true, retryAfterMs: 0 };
}

// Best-effort caller identity for unauthenticated routes -- x-forwarded-for
// isn't spoof-proof (a determined attacker can rotate IPs), but it's a
// real, meaningful speed bump against casual abuse/scripted brute force,
// which is the actual threat model for a passwordless-email/TOTP flow.
export function clientIp(req: Request): string {
  const fwd = req.headers.get("x-forwarded-for");
  if (fwd) return fwd.split(",")[0].trim();
  return "unknown";
}
