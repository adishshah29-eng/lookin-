import Link from "next/link";
import { Banner } from "../../parts";

export default function NotFound() {
  return (
    <main>
      <Banner title="This category isn’t available" line="It may have been renamed, or the link has a typo.">
        <div className="buttons more"><Link href="/shop" className="btn">See all kurtis</Link></div>
      </Banner>
    </main>
  );
}
