// Turns a raw User-Agent header into a short, human-readable label like
// "Chrome on macOS" or "Safari on iPhone" -- deliberately regex-based
// rather than pulling in ua-parser-js, since Login History / Active
// Devices / Trusted Devices only need a stable, friendly bucket to group
// on, not exhaustive UA parsing. Order matters below (checked top to
// bottom) since e.g. Edge and Opera both contain "Chrome" in their UA
// string too.

function detectBrowser(ua: string): string {
  if (/Edg\//.test(ua)) return "Edge";
  if (/OPR\//.test(ua)) return "Opera";
  if (/Firefox\//.test(ua)) return "Firefox";
  if (/CriOS\//.test(ua)) return "Chrome"; // Chrome on iOS
  if (/Chrome\//.test(ua)) return "Chrome";
  if (/Safari\//.test(ua) && /Version\//.test(ua)) return "Safari";
  return "Unknown browser";
}

function detectOS(ua: string): string {
  if (/iPhone/.test(ua)) return "iPhone";
  if (/iPad/.test(ua)) return "iPad";
  if (/Android/.test(ua)) return "Android";
  if (/Mac OS X/.test(ua)) return "macOS";
  if (/Windows NT/.test(ua)) return "Windows";
  if (/Linux/.test(ua)) return "Linux";
  return "Unknown OS";
}

// The label used as this device's stable identity throughout Login
// History / Active Devices / Trusted Devices (see prisma schema's
// LoginEvent.device / TrustedDevice.device).
export function parseDeviceLabel(userAgent?: string | null): string {
  if (!userAgent) return "Unknown device";
  return `${detectBrowser(userAgent)} on ${detectOS(userAgent)}`;
}
