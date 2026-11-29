import { createClient } from "@supabase/supabase-js";
import { connection } from "next/server";

/**
 * Called once a day by Vercel (vercel.json): Supabase's free plan pauses a database after about
 * a week without requests, which would take the whole shop down. Reads one public row, nothing else.
 */
export async function GET() {
  await connection(); // a real database read each time, never a cached answer
  const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, { auth: { persistSession: false } });
  const { error } = await db.from("settings").select("id").single();
  if (error) {
    console.error("keepalive: database did not answer", error.message);
    return new Response("database did not answer", { status: 503 });
  }
  return new Response("ok");
}
