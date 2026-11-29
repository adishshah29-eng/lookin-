import { Suspense } from "react";
import { Tabs } from "./tabs";

export default function PanelLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="shell">
      <Suspense fallback={null}>
        <Tabs />
      </Suspense>
      <main className="panel">
        {children}
      </main>
    </div>
  );
}
