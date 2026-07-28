"use client";

import { useEffect, useState } from "react";
import { signIn, getProviders } from "next-auth/react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { config } from "@/lib/config";
import BrandMark from "@/components/BrandMark";

// Only lists whatever's actually registered on the server (see
// lib/auth.ts) -- google/azure-ad only show up here once their env vars
// are set, so this reflects real configuration rather than a hardcoded
// guess about what's available.
type SsoProviders = { google?: boolean; azureAd?: boolean };

export default function SignInPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const justRegistered = searchParams.get("registered") === "1";
  const [email, setEmail] = useState("");
  const [totpCode, setTotpCode] = useState("");
  // Set once /api/auth-check-2fa (or a failed sign-in attempt) tells us
  // this account needs a code -- flips the form to its second step.
  const [needsCode, setNeedsCode] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);
  const [sso, setSso] = useState<SsoProviders>({});
  const ssoError = searchParams.get("error");

  useEffect(() => {
    getProviders().then((providers) => {
      if (!providers) return;
      setSso({ google: !!providers.google, azureAd: !!providers["azure-ad"] });
    });
  }, []);

  async function handleEmailSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setChecking(true);
    try {
      const res = await fetch("/api/auth-check-2fa", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = await res.json();
      if (data.twoFactorEnabled) {
        setNeedsCode(true);
        setChecking(false);
        return;
      }
    } catch {
      // If the precheck itself fails, fall through to a normal sign-in
      // attempt -- authorize() will still ask for a code via the
      // 2FA_REQUIRED error path below if this account actually needs one.
    }
    await doSignIn();
  }

  async function handleCodeSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    await doSignIn();
  }

  async function doSignIn() {
    setChecking(true);
    const res = await signIn<"credentials">("credentials", {
      email,
      totpCode,
      redirect: false,
    });
    setChecking(false);
    if (res?.error === "2FA_REQUIRED") {
      setNeedsCode(true);
      return;
    }
    if (res?.error) {
      setError(res.error);
    } else {
      router.push("/feed");
    }
  }

  return (
    <div className="flex justify-center py-12 px-4">
      <div className="w-full max-w-[360px] bg-white border border-gray-200 rounded-xl p-8">
        <div className="flex flex-col items-center mb-6">
          <div className="mb-3">
            <BrandMark size={40} />
          </div>
          <h1 className="text-lg font-medium">Welcome back</h1>
          <p className="text-sm text-gray-500 text-center mt-1">
            Your company&apos;s internal space to connect and share updates.
          </p>
        </div>

        {justRegistered && (
          <p className="text-xs text-green-700 bg-green-50 rounded-md px-3 py-2 mb-4 text-center">
            Account created -- sign in below with the same email.
          </p>
        )}

        {!needsCode && (
          <>
            {ssoError && (
              <p className="text-xs text-red-600 bg-red-50 rounded-md px-3 py-2 mb-3 text-center">
                {ssoError === "AccessDenied"
                  ? `That account isn't a @${config.emailDomain} address, so it can't sign in here.`
                  : "Sign-in failed. Please try again."}
              </p>
            )}
            <button
              disabled={!sso.google}
              onClick={() => signIn("google", { callbackUrl: "/feed" })}
              title={sso.google ? undefined : "Wire up a real Google Workspace OAuth app to enable this (see SSO_SETUP.md)"}
              className="w-full flex items-center justify-center gap-2 mb-2 border border-gray-200 rounded-md py-2 text-sm disabled:text-gray-400 disabled:cursor-not-allowed hover:bg-gray-50"
            >
              Continue with Google Workspace
            </button>
            <button
              disabled={!sso.azureAd}
              onClick={() => signIn("azure-ad", { callbackUrl: "/feed" })}
              title={sso.azureAd ? undefined : "Wire up a real Microsoft Entra OAuth app to enable this (see SSO_SETUP.md)"}
              className="w-full flex items-center justify-center gap-2 border border-gray-200 rounded-md py-2 text-sm disabled:text-gray-400 disabled:cursor-not-allowed hover:bg-gray-50"
            >
              Continue with Microsoft Entra
            </button>

            <div className="flex items-center gap-3 my-5">
              <div className="flex-1 h-px bg-gray-200" />
              <span className="text-xs text-gray-400">demo sign-in</span>
              <div className="flex-1 h-px bg-gray-200" />
            </div>
          </>
        )}

        {!needsCode ? (
          <form onSubmit={handleEmailSubmit}>
            <label className="text-sm text-gray-600 block mb-1">Work email</label>
            <input
              type="email"
              required
              placeholder={`name@${config.emailDomain}`}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full border border-gray-200 rounded-md px-3 py-2 mb-3 text-sm"
            />
            {error && <p className="text-xs text-red-600 mb-3">{error}</p>}
            <button
              type="submit"
              disabled={checking}
              className="w-full bg-accent text-white rounded-md py-2 text-sm font-medium disabled:opacity-60"
            >
              {checking ? "Checking..." : "Continue"}
            </button>
          </form>
        ) : (
          <form onSubmit={handleCodeSubmit}>
            <p className="text-sm text-gray-600 mb-1">Authenticator code</p>
            <p className="text-xs text-gray-400 mb-3">
              This account has two-factor authentication on. Enter the 6-digit code from your authenticator app.
            </p>
            <input
              type="text"
              inputMode="numeric"
              autoFocus
              required
              placeholder="123456"
              value={totpCode}
              onChange={(e) => setTotpCode(e.target.value)}
              className="w-full border border-gray-200 rounded-md px-3 py-2 mb-3 text-sm tracking-widest text-center"
            />
            {error && <p className="text-xs text-red-600 mb-3">{error}</p>}
            <button
              type="submit"
              disabled={checking}
              className="w-full bg-accent text-white rounded-md py-2 text-sm font-medium disabled:opacity-60"
            >
              {checking ? "Verifying..." : "Verify & sign in"}
            </button>
            <button
              type="button"
              onClick={() => {
                setNeedsCode(false);
                setTotpCode("");
                setError(null);
              }}
              className="w-full text-xs text-gray-400 mt-3 hover:underline"
            >
              Use a different email
            </button>
          </form>
        )}

        <p className="text-xs text-gray-400 text-center mt-5">
          New here?{" "}
          <Link href="/signup" className="text-accent hover:underline">
            Create an account
          </Link>
        </p>
      </div>
    </div>
  );
}
