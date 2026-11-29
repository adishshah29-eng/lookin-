// Started by Playwright: the stand-in services, then the real shop built and served against them.
// Every setting the shop reads is overridden, so a test can never reach the real database or Razorpay.
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { SECRETS, startStandIn } from "./stand-in.mjs";

const root = fileURLToPath(new URL("../../", import.meta.url));
const stub = Number(process.env.STUB_PORT), app = Number(process.env.APP_PORT);
if (!stub || !app) throw new Error("STUB_PORT and APP_PORT are needed");
await startStandIn(stub);

const env = {
  ...process.env,
  NEXT_PUBLIC_SUPABASE_URL: `http://localhost:${stub}`, NEXT_PUBLIC_SUPABASE_ANON_KEY: SECRETS.anon, SUPABASE_SERVICE_ROLE_KEY: SECRETS.service,
  NEXT_PUBLIC_SITE_URL: `http://localhost:${app}`, VERCEL_PROJECT_PRODUCTION_URL: "", CHECKOUT_OPEN: "yes",
  NEXT_PUBLIC_RAZORPAY_KEY_ID: SECRETS.razorpayId, RAZORPAY_KEY_SECRET: SECRETS.razorpaySecret, RAZORPAY_WEBHOOK_SECRET: SECRETS.webhook,
  RAZORPAY_API_URL: `http://localhost:${stub}`, RESEND_API_KEY: "", BLOG_DRAFTS: "yes",
};
const next = (args) => new Promise((done) => {
  const child = spawn(process.execPath, [`${root}node_modules/next/dist/bin/next`, ...args], { cwd: root, stdio: "inherit", env });
  const stop = () => child.kill();
  process.once("SIGTERM", stop);
  process.once("SIGINT", stop);
  process.once("exit", stop);
  child.on("exit", done);
});
// NEXT_PUBLIC values are fixed at build time, so a build per run; the random port keeps cached data from an earlier run out
if (!process.env.SKIP_BUILD && (await next(["build"]))) process.exit(1);
process.exit(await next(["start", "-p", String(app)]));
