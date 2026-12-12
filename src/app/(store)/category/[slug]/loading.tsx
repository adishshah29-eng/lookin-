import { CardsSk, Loading, Sk } from "@/components/sk";

// shown while the category loads; crawlers wait for the finished page (next.config.ts)
export default function CategoryLoading() {
  return (
    <main className="shop">
      <div className="wrap">
        <Loading><div className="mb-8 mt-8"><Sk w={220} h={34} /></div><CardsSk /></Loading>
      </div>
    </main>
  );
}
