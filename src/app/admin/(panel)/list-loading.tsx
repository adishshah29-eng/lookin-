import { Loading, Sk } from "@/components/sk";

// every admin page reads the sign-in cookie, so it renders per request behind this: a page title, a row of figures, a list (the dashboard has its own, in loading.tsx)
export default function ListLoading() {
  return (
    <Loading>
      <div className="page-head"><Sk w={160} h={28} /></div>
      <div className="grid gap-4">
        <div className="card metrics">
          {[0, 1, 2].map((i) => <div key={i} className="grid gap-2"><Sk w="60%" h={14} /><Sk w="40%" h={26} /></div>)}
        </div>
        <div className="card flush">
          <ul className="index">
            {Array.from({ length: 6 }, (_, i) => (
              <li key={i} className="index-row grid-cols-[minmax(0,1fr)_auto] items-center"><Sk w="55%" h={16} /><Sk w={72} h={22} r={11} /></li>
            ))}
          </ul>
        </div>
      </div>
    </Loading>
  );
}
