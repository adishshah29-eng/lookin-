"use client";

/** Shown instead of a page that couldn't load, usually a passing database or network fault. */
export default function StoreError({ retry }: { retry: () => void }) {
  return (
    <main className="order">
      <header className="banner">
        <div className="wrap">
          <h1>Something went wrong</h1>
          <div className="rule" aria-hidden="true"><i /></div>
          <p>This page couldn’t load. Your cart is saved.</p>
          <div className="buttons more"><button type="button" className="btn" onClick={() => retry()}>Try again</button></div>
        </div>
      </header>
    </main>
  );
}
