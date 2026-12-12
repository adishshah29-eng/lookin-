import { Loading, Sk } from "@/components/sk";

// shown while the kurti loads; crawlers wait for the finished page (next.config.ts)
export default function ProductLoading() {
  return (
    <main className="product">
      <div className="wrap">
        <Loading>
          <div className="product-grid">
            <div className="gallery"><Sk className="block aspect-[3/4]" h="auto" w="100%" r={14} /></div>
            <div className="grid content-start gap-4">
              <Sk w="75%" h={34} /><Sk w={110} h={26} /><Sk w="100%" h={44} r={22} />
              <div className="flex gap-2">{[0, 1, 2, 3, 4].map((i) => <Sk key={i} w={48} h={48} r={24} />)}</div>
              <Sk w="100%" h={52} r={26} /><Sk w="100%" h={14} /><Sk w="90%" h={14} /><Sk w="60%" h={14} />
            </div>
          </div>
        </Loading>
      </div>
    </main>
  );
}
