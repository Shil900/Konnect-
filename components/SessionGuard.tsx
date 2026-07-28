"use client";

import { useEffect } from "react";
import { useSession, signOut } from "next-auth/react";

// Watches for the current session's JWT having been invalidated by a
// "Sign out of all devices" action elsewhere (see lib/auth.ts's jwt
// callback, which compares the token's stamped sessionVersion against the
// DB's current one on every refresh). NextAuth re-runs that check
// periodically/on focus, so there's a small propagation delay between the
// sign-out-all action and this tab noticing -- an accepted, reasonable
// limit of stateless JWT sessions, not a bug.
export default function SessionGuard() {
  const { data: session } = useSession();

  useEffect(() => {
    if ((session as any)?.invalid) {
      signOut({ callbackUrl: "/signin" });
    }
  }, [session]);

  return null;
}
