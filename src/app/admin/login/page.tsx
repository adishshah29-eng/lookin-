import { ActionForm } from "../action-form";
import { signIn } from "../actions";

export default function Login() {
  return (
    <main className="login">
      <ActionForm action={signIn} className="card">
        <div>
          <p className="mark">LOOK IN</p>
          <h1 className="mt-3">Log in</h1>
          <p className="hint">to the shop’s admin</p>
        </div>
        <label className="field">
          Email
          <input name="email" type="email" autoComplete="username" required />
        </label>
        <label className="field">
          Password
          <input name="password" type="password" autoComplete="current-password" required />
        </label>
        <button className="button w-full">Log in</button>
      </ActionForm>
    </main>
  );
}
