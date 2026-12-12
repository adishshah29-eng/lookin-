import { Loading, Sk } from "@/components/sk";

// shown while the page loads; crawlers wait for the finished page (next.config.ts)
export default function DocLoading() {
  return (
    <main className="doc">
      <div className="wrap">
        <Loading>
          <div className="mt-8 grid gap-3">
            <Sk w="60%" h={36} />
            {[100, 96, 98, 90, 100, 70].map((p, i) => <Sk key={i} w={`${p}%`} h={14} />)}
          </div>
        </Loading>
      </div>
    </main>
  );
}
