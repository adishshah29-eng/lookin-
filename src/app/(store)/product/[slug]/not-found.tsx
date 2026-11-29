import Link from "next/link";

export default function NotFound() {
  return (
    <div className="head">
      <h1>This kurti isn’t available</h1>
      <p>It may have been taken down, or the link has a typo.</p>
      <div className="buttons more"><Link href="/shop" className="btn">See all kurtis</Link></div>
    </div>
  );
}
