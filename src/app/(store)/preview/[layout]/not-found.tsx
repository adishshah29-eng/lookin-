import Link from "next/link";
import { Banner } from "../../parts";

export default function NotFound() {
  return (
    <main className="doc">
      <Banner title="There’s no such layout" line="The address may have a typo.">
        <div className="buttons more"><Link href="/" className="btn">Go to the shop</Link></div>
      </Banner>
    </main>
  );
}
