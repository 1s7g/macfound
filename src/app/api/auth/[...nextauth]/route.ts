import { NextRequest, NextResponse } from "next/server";

import { handlers, normalizeEmail } from "@/lib/auth";
import { consume, POLICY, signInVerifyKey } from "@/lib/rate-limit";

/**
 * Auth.js route handler, wrapped to rate-limit code verification.
 *
 * Auth.js verifies an emailed code inside its own callback route, so there is
 * no callback hook where a failed attempt can be counted. Wrapping the handler
 * is the seam: every request to the callback is an attempt to redeem a code,
 * and without a cap here a 6-digit code is brute-forceable.
 *
 * GET only, on purpose. Auth.js also redeems codes over POST, and sends them
 * from POST /signin, and neither would pass through a limit. Nothing here needs
 * them: signing in and out go through server actions, which call Auth.js
 * directly rather than over HTTP.
 */

const CALLBACK_PREFIX = "/api/auth/callback";

/**
 * In development, point Auth.js at the address the browser actually used.
 *
 * Next's dev server reports every request URL as localhost:3000, and Auth.js
 * builds its post-sign-in redirect from that URL. A phone testing over Wi-Fi
 * (http://192.168.x.x:3000) was therefore sent to "localhost" after a correct
 * code — its own loopback, where nothing is running — and retrying spent the
 * single-use code. Production URLs are already correct, so this is dev-only.
 */
function withBrowserHost(request: NextRequest): NextRequest {
  if (process.env.NODE_ENV !== "development") return request;
  const host = request.headers.get("host");
  const url = new URL(request.url);
  if (!host || url.host === host) return request;
  url.host = host;
  return new NextRequest(url, request);
}

export async function GET(incoming: NextRequest) {
  const request = withBrowserHost(incoming);
  const url = new URL(request.url);

  if (url.pathname.startsWith(CALLBACK_PREFIX)) {
    // Exactly one of each, already normalised. With a repeated parameter, the
    // limit would count one address while Auth.js, which reads the last one,
    // checked the code against another — unlimited guesses at any account.
    const emails = url.searchParams.getAll("email");
    const tokens = url.searchParams.getAll("token");
    const [email] = emails;
    if (emails.length !== 1 || tokens.length !== 1 || !email || email !== normalizeEmail(email)) {
      return NextResponse.redirect(new URL("/signin/error?error=Verification", url.origin), {
        status: 302,
      });
    }

    const { limit, windowSeconds } = POLICY.signInVerifyPerEmail;
    const result = await consume(signInVerifyKey(email), limit, windowSeconds);
    if (!result.allowed) {
      // Redirect rather than 429 — this is a browser navigation, so the user
      // should land on a page that explains what happened.
      const tooMany = new URL("/signin/error?reason=too-many-attempts", url.origin);
      return NextResponse.redirect(tooMany, { status: 302 });
    }
  }

  return handlers.GET(request);
}
