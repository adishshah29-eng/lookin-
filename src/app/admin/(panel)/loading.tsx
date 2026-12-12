import { Loading, Sk } from "@/components/sk";

// the dashboard while it loads: the figures, the chart and four smaller cards, in the places they will appear
export default function DashboardLoading() {
  return (
    <Loading>
      <div className="page-head"><Sk w={90} h={28} /><div className="actions"><Sk w={240} h={32} r={8} /></div></div>
      <div className="grid gap-4">
        <div className="kpis">
          {[0, 1, 2, 3].map((i) => <div key={i} className="card grid gap-2"><Sk w="50%" h={14} /><Sk w="70%" h={26} /><Sk w={60} h={20} r={8} /></div>)}
        </div>
        <div className="card"><Sk w={120} h={16} /><Sk className="mt-3" w="100%" h={190} r={8} /></div>
        <div className="duo">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="card grid gap-3"><Sk w={110} h={16} />{[90, 70, 50].map((w) => <Sk key={w} w={`${w}%`} h={12} />)}</div>
          ))}
        </div>
      </div>
    </Loading>
  );
}
