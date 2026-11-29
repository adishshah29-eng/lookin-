import Link from "next/link";
import { AdminIcon } from "./icons";

/** A page's title row: an optional way back, the title with its badges, a line under it, and actions on the right. */
export function PageHead({ title, back, badges, sub, actions }: {
  title: string; back?: [href: string, label: string]; badges?: React.ReactNode; sub?: React.ReactNode; actions?: React.ReactNode;
}) {
  return (
    <div className="page-head">
      {back && <Link href={back[0]} className="back" aria-label={back[1]}><AdminIcon name="back" /></Link>}
      <div className="title"><h1>{title}</h1>{badges}</div>
      {actions && <div className="actions">{actions}</div>}
      {sub && <p className="sub">{sub}</p>}
    </div>
  );
}
