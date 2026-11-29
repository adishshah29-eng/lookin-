"use client";

import { startTransition, useActionState, type ReactNode } from "react";

export type ActionState = { error: string };
type Props = {
  action: (state: ActionState, form: FormData) => Promise<ActionState>;
  children: ReactNode;
  className?: string;
  /** asked before sending, for things that can't be undone */
  confirm?: string;
};

/** A form for a server action: shows its error, blocks double taps and keeps what was typed. */
export function ActionForm({ action, children, className, confirm }: Props) {
  const [state, run, pending] = useActionState(action, { error: "" });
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
