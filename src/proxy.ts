// Keeps the admin's session fresh and sends signed-out visitors to the login page.
// This is a convenience check only: requireAdmin() and Row Level Security are the real guard.
import { NextResponse, type NextRequest } from "next/server";
import { ACCESS_COOKIE, REFRESH_COOKIE, authClient, sessionCookies } from "@/lib/session";

export const config = { matcher: ["/admin/:path*"] };

/** True when the token has more than a minute left. Not a verification. */
function stillValid(token?: string) {
  try {
    const { exp } = JSON.parse(Buffer.from(token!.split(".")[1], "base64url").toString());
    return exp * 1000 > Date.now() + 60_000;
  } catch {
    return false;
  }
}

export async function proxy(request: NextRequest) {
  if (request.nextUrl.pathname === "/admin/login") return NextResponse.next();
  if (stillValid(request.cookies.get(ACCESS_COOKIE)?.value)) return NextResponse.next();

  const refresh_token = request.cookies.get(REFRESH_COOKIE)?.value;
  if (refresh_token) {
    const { data } = await authClient().auth.refreshSession({ refresh_token });
    if (data.session) {
      const fresh = sessionCookies(data.session);
      // on the request too, so the page being rendered sees the new token
      for (const c of fresh) request.cookies.set(c.name, c.value);
      const response = NextResponse.next({ request: { headers: request.headers } });
      for (const c of fresh) response.cookies.set(c);
      return response;
    }
  }
  // a form post goes through to its action, which redirects properly
  if (request.method !== "GET") return NextResponse.next();
  return NextResponse.redirect(new URL("/admin/login", request.url));
}
