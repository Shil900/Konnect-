# Setting up real SSO (Google Workspace / Microsoft Entra)

The app now supports real OAuth sign-in through `next-auth`'s Google and
Azure AD providers (`lib/auth.ts`). I can't create these OAuth apps myself
-- only someone with admin rights on your Google Workspace or Microsoft
Entra (Azure AD) tenant can register them. Once you've created one and
dropped its credentials into `.env`, the corresponding button on the
sign-in page goes from disabled to fully working automatically -- no code
changes needed.

Both providers are optional and independent: set up one, both, or neither.
With neither set, the app behaves exactly as it did before (email-based
demo login only).

## How it behaves once enabled

- Only `@<your domain>` accounts can sign in -- enforced server-side in the
  `signIn` callback in `lib/auth.ts`, same domain used everywhere else
  (`NEXT_PUBLIC_COMPANY_EMAIL_DOMAIN` in `.env`).
- First successful SSO sign-in auto-creates the account (name + photo
  pulled from the provider profile) -- no separate manual `/signup` step.
  The email-code signup flow still exists for the demo/credentials login.
- The app's own 2FA (Settings > Security) is not asked for on SSO sign-ins
  -- your identity provider's own MFA policy is what's protecting the
  account at that point.
- Everything downstream (sessions, "sign out of all devices", login
  history, notifications) works identically regardless of which sign-in
  method was used.

## Google Workspace

1. Go to the [Google Cloud Console](https://console.cloud.google.com/), create a project (or pick an existing one).
2. **APIs & Services > OAuth consent screen** -- set User Type to "Internal" if this is a Workspace-managed domain (restricts sign-in to your org automatically at Google's level, on top of the app's own domain check). Fill in the required app name/support email fields.
3. **APIs & Services > Credentials > Create Credentials > OAuth client ID** -- Application type: "Web application".
4. Under **Authorized redirect URIs**, add:
   - `http://localhost:3000/api/auth/callback/google` (local dev)
   - `https://<your-production-domain>/api/auth/callback/google` (once deployed)
5. Copy the generated **Client ID** and **Client Secret** into `.env`:
   ```
   GOOGLE_CLIENT_ID="..."
   GOOGLE_CLIENT_SECRET="..."
   ```
6. Restart the dev server. "Continue with Google Workspace" is now live on `/signin`.

## Microsoft Entra (Azure AD)

1. Go to the [Azure Portal](https://portal.azure.com/) > **Microsoft Entra ID > App registrations > New registration**.
2. Name it (e.g. "KenGen Connect"). Under **Supported account types**, choose "Accounts in this organizational directory only" (single tenant) unless you specifically need multi-tenant.
3. Under **Redirect URI**, choose platform "Web" and add:
   - `http://localhost:3000/api/auth/callback/azure-ad` (local dev)
   - `https://<your-production-domain>/api/auth/callback/azure-ad` (once deployed)
4. After creation, note the **Application (client) ID** and **Directory (tenant) ID** from the app's Overview page.
5. Go to **Certificates & secrets > New client secret** -- copy the secret **value** immediately (it's hidden after you leave the page).
6. Put all three into `.env`:
   ```
   AZURE_AD_CLIENT_ID="..."
   AZURE_AD_CLIENT_SECRET="..."
   AZURE_AD_TENANT_ID="..."
   ```
7. Restart the dev server. "Continue with Microsoft Entra" is now live on `/signin`.

## Verifying it worked

1. Restart the dev server after editing `.env` (env vars are only read at process start).
2. Open `/signin` -- the relevant button should no longer be greyed out.
3. Sign in with a real `@<your domain>` account from that provider. You should land on `/feed` and see your name/photo pulled from the account.
4. Try a non-domain account (e.g. a personal Gmail) -- it should be rejected with "That account isn't a @&lt;domain&gt; address, so it can't sign in here."

## If you want to fully retire the demo email login

Once real SSO is confirmed working, you can remove the `CredentialsProvider`
block from `lib/auth.ts` and the demo form from `app/signin/page.tsx` to make
SSO the only way in. I left both in place for now since I can't test against
your real Google/Azure tenant myself -- safer to keep the fallback until
you've confirmed the real thing works end to end.
