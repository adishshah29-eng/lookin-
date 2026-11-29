// every admin page reads the sign-in cookie, so it renders per request behind this
export default function Loading() {
  return <p role="status">Loading…</p>;
}
