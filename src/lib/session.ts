// The admin's Supabase session, kept in two httpOnly cookies. Used by proxy.ts and server code.
import { createClient, type Session } from "@supabase/supabase-js";

export const ACCESS_COOKIE = "li_access";
export const REFRESH_COOKIE = "li_refresh";

export const cookieOptions = {
  httpOnly: true,
  sameSite: "lax",
  secure: process.env.NODE_ENV === "production",
  path: "/admin",
  maxAge: 60 * 60 * 24 * 30,
} as const;

export const sessionCookies = (s: Session) => [
  { name: ACCESS_COOKIE, value: s.access_token, ...cookieOptions },
  { name: REFRESH_COOKIE, value: s.refresh_token, ...cookieOptions },
];

/** A client with no signed-in user: only for signing in and refreshing. */
export const authClient = () =>
  createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

/** A client acting as the token's user, so Row Level Security decides what it may do. */
export const userClient = (token: string) =>
  createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    accessToken: async () => token,
  });
