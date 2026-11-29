"use client";

import { unstable_rethrow } from "next/navigation";
import { startTransition, useActionState, type ReactNode } from "react";

export type ActionState = { error: string };
type Props = {
  action: (state: ActionState, form: FormData) => Promise<ActionState>;
  children: ReactNode;
  className?: string;
  /** asked before sending, for things that can't be undone */
  confirm?: string;
};

const FAILED = { error: "That did not go through. Check your connection, then reload the page to see whether it saved." };

/** A form for a server action: shows its error, blocks double taps and keeps what was typed. */
export function ActionForm({ action, children, className, confirm }: Props) {
  const [state, run, pending] = useActionState(async (previous: ActionState, form: FormData) => {
    try {
      return await action(previous, form);
    } catch (e) {
      unstable_rethrow(e); // a redirect, say to the login page, must go through
      return FAILED;
    }
  }, { error: "" });
  return (
    <form
      action={run}
      // React clears forms sent through `action` alone, losing the typing when there's an error
      onSubmit={(e) => {
        e.preventDefault();
        if (confirm && !window.confirm(confirm)) return;
        const data = new FormData(e.currentTarget);
        startTransition(() => run(data));
      }}
      className={className}
    >
      <fieldset disabled={pending} className="contents">{children}</fieldset>
      {state.error && <p role="alert" className="error">{state.error}</p>}
    </form>
  );
}
