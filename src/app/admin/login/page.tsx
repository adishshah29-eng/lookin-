import { ActionForm } from "../action-form";
import { signIn } from "../actions";

export default function Login() {
  return (
    <main className="mx-auto max-w-sm px-4 py-16">
      <h1>Look In admin</h1>
      <ActionForm action={signIn} className="card mt-6 grid gap-4">
        <label className="field">
          Email
          <input name="email" type="email" autoComplete="username" required />
        </label>
        <label className="field">
          Password
          <input name="password" type="password" autoComplete="current-password" required />
        </label>
        <button className="button">Sign in</button>
      </ActionForm>
    </main>
  );
}
