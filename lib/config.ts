// Central place for the branding/identity of whoever forks this starter.
// Override any of these via environment variables -- nothing else in the
// codebase should hardcode a company name or email domain again.

export const config = {
  companyName: process.env.NEXT_PUBLIC_COMPANY_NAME ?? "Your Company",
  productName: process.env.NEXT_PUBLIC_PRODUCT_NAME ?? "Connect",
  // Only @<emailDomain> addresses can sign in. Used by lib/auth.ts.
  // NEXT_PUBLIC_ is required here (not just COMPANY_EMAIL_DOMAIN) because
  // the sign-in page is a client component and needs to read this value
  // in the browser too -- a server-only var would render differently on
  // the server vs. the client and trigger a hydration mismatch.
  emailDomain: process.env.NEXT_PUBLIC_COMPANY_EMAIL_DOMAIN ?? "kengen.co.ke",
};

export const fullProductName = `${config.companyName} ${config.productName}`;
