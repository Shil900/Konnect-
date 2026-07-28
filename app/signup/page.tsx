"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { config } from "@/lib/config";
import BrandMark from "@/components/BrandMark";

export default function SignUpPage() {
  const router = useRouter();
  const [step, setStep] = useState<"details" | "code">("details");
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [title, setTitle] = useState("");
  const [team, setTeam] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [resending, setResending] = useState(false);

  async function requestCode() {
    const res = await fetch("/api/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, name, title, team }),
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      throw new Error(data.error ?? "Couldn't send a verification code.");
    }
  }

  async function handleDetailsSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      await requestCode();
      setStep("code");
    } catch (err: any) {
      setError(err.message ?? "Couldn't create that account.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCodeSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch("/api/register/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, code }),
      });
      if (res.ok) {
        router.push("/signin?registered=1");
      } else {
        const data = await res.json().catch(() => ({}));
        setError(data.error ?? "That code isn't right.");
      }
    } finally {
      setSubmitting(false);
    }
  }

  async function handleResend() {
    if (resending) return;
    setResending(true);
    setError(null);
    setNotice(null);
    try {
      await requestCode();
      setNotice("A new code is on its way.");
    } catch (err: any) {
      setError(err.message ?? "Couldn't resend the code.");
    } finally {
      setResending(false);
    }
  }

  return (
    <div className="flex justify-center py-12 px-4">
      <div className="w-full max-w-[380px] bg-white border border-gray-200 rounded-xl p-8">
        <div className="flex flex-col items-center mb-6">
          <div className="mb-3">
            <BrandMark size={40} />
          </div>
          {step === "details" ? (
            <>
              <h1 className="text-lg font-medium">Create your account</h1>
              <p className="text-sm text-gray-500 text-center mt-1">
                One-time setup -- after this you'll sign in with just your work email.
              </p>
            </>
          ) : (
            <>
              <h1 className="text-lg font-medium">Check your email</h1>
              <p className="text-sm text-gray-500 text-center mt-1">
                We sent a 6-digit code to <span className="font-medium text-gray-700">{email}</span>
              </p>
            </>
          )}
        </div>

        {step === "details" ? (
          <form onSubmit={handleDetailsSubmit} className="flex flex-col gap-3">
            <div>
              <label className="text-sm text-gray-600 block mb-1">Work email</label>
              <input
                type="email"
                required
                placeholder={`name@${config.emailDomain}`}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full border border-gray-200 rounded-md px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="text-sm text-gray-600 block mb-1">Full name</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full border border-gray-200 rounded-md px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="text-sm text-gray-600 block mb-1">
                Job title <span className="text-gray-400">(optional)</span>
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full border border-gray-200 rounded-md px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="text-sm text-gray-600 block mb-1">
                Department <span className="text-gray-400">(optional)</span>
              </label>
              <input
                type="text"
                value={team}
                onChange={(e) => setTeam(e.target.value)}
                placeholder="e.g. Geothermal Development"
                className="w-full border border-gray-200 rounded-md px-3 py-2 text-sm"
              />
            </div>

            {error && <p className="text-xs text-red-600">{error}</p>}

            <button
              type="submit"
              disabled={submitting}
              className="w-full bg-accent text-white rounded-md py-2 text-sm font-medium disabled:opacity-50 mt-1"
            >
              {submitting ? "Sending code..." : "Send verification code"}
            </button>
          </form>
        ) : (
          <form onSubmit={handleCodeSubmit} className="flex flex-col gap-3">
            <div>
              <label className="text-sm text-gray-600 block mb-1">6-digit code</label>
              <input
                type="text"
                inputMode="numeric"
                autoFocus
                required
                maxLength={6}
                placeholder="000000"
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                className="w-full border border-gray-200 rounded-md px-3 py-2 text-center text-lg tracking-[0.5em] font-semibold"
              />
            </div>

            {error && <p className="text-xs text-red-600">{error}</p>}
            {notice && <p className="text-xs text-emerald-600">{notice}</p>}

            <button
              type="submit"
              disabled={submitting || code.length !== 6}
              className="w-full bg-accent text-white rounded-md py-2 text-sm font-medium disabled:opacity-50 mt-1"
            >
              {submitting ? "Verifying..." : "Verify and create account"}
            </button>

            <div className="flex items-center justify-between text-xs text-gray-400 mt-1">
              <button type="button" onClick={() => setStep("details")} className="hover:underline">
                ← Edit details
              </button>
              <button type="button" onClick={handleResend} disabled={resending} className="text-accent hover:underline disabled:opacity-50">
                {resending ? "Resending..." : "Resend code"}
              </button>
            </div>
          </form>
        )}

        <p className="text-xs text-gray-400 text-center mt-5">
          Already have an account?{" "}
          <Link href="/signin" className="text-accent hover:underline">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
