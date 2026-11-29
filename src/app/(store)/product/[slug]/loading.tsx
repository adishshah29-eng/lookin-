// shown while the kurti loads; crawlers wait for the finished page (next.config.ts)
export default function Loading() {
  return (
    <main className="product">
      <div className="wrap">
        <p role="status" className="note">Loading the kurti…</p>
      </div>
    </main>
  );
}
