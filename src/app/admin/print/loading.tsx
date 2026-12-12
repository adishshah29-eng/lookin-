import { Loading, Sk } from "@/components/sk";

export default function PrintLoading() {
  return <Loading><div className="grid gap-3 p-6"><Sk w={160} h={28} /><Sk w="100%" h={220} r={8} /></div></Loading>;
}
