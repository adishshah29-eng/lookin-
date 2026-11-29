import Link from "next/link";
import { Banner } from "../../parts";

export default function NotFound() {
  return (
    <main>
      <Banner title="This guide isn’t available" line="It may have been taken down, or the link has a typo.">
        <div className="buttons more"><Link href="/blog" className="btn">All guides</Link></div>
      </Banner>
    </main>
  );
}
