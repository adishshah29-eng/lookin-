"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { rateLimit } from "@/lib/server";
import { ACCESS_COOKIE, REFRESH_COOKIE, authClient, cookieOptions, sessionCookies, userClient } from "@/lib/session";

export async function signIn(_: { error: string }, form: FormData) {
  const email = String(form.get("email") ?? "").trim();
  const password = String(form.get("password") ?? "");
  if (!email || !password) return { error: "Enter your email and password." };
  if (await rateLimit("signin", 10)) return { error: "Too many tries. Please wait a few minutes." };

  const { data, error } = await authClient().auth.signInWithPassword({ email, password });
  if (error || !data.session) {
    const wrong = error?.code === "invalid_credentials";
    return { error: wrong ? "Wrong email or password." : "Could not sign in. Try again in a minute." };
  }
  const { data: isAdmin } = await userClient(data.session.access_token).rpc("is_admin");
  if (isAdmin !== true) return { error: "This account cannot use the admin." };

  const jar = await cookies();
  for (const c of sessionCookies(data.session)) jar.set(c);
  redirect("/admin");
}

export async function signOut() {
  const jar = await cookies();
  const token = jar.get(ACCESS_COOKIE)?.value;
  // ends the session at Supabase too; the cookies go either way
  if (token) {
    await fetch(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/auth/v1/logout?scope=local`, {
      method: "POST",
      headers: { apikey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, authorization: `Bearer ${token}` },
    }).catch(() => {});
  }
  for (const name of [ACCESS_COOKIE, REFRESH_COOKIE]) jar.set(name, "", { ...cookieOptions, maxAge: 0 });
  redirect("/admin/login");
}
