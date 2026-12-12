// Line icons for the admin frame, 20 by 20, drawn in the current text colour.
const PATHS = {
  home: "M3.5 9 10 3.5 16.5 9v7a1 1 0 0 1-1 1H12v-4.5H8V17H4.5a1 1 0 0 1-1-1Z",
  orders: "M3.5 10.5V15a1.5 1.5 0 0 0 1.5 1.5h10a1.5 1.5 0 0 0 1.5-1.5v-4.5m-13 0L5.6 4.4A1.5 1.5 0 0 1 7 3.5h6a1.5 1.5 0 0 1 1.4.9l2.1 6.1m-13 0H7l1 2h4l1-2h3.5",
  products: "M10.6 3.5H16a.5.5 0 0 1 .5.5v5.4a1 1 0 0 1-.3.7l-6.6 6.6a1 1 0 0 1-1.4 0l-5-5a1 1 0 0 1 0-1.4l6.6-6.6a1 1 0 0 1 .8-.2ZM13.2 7.2h.01",
  customers: "M7.5 9a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm-5 7.5a5 5 0 0 1 10 0m1.5-7.6a2.6 2.6 0 1 0 0-5.2m1.6 12.8h2a4.5 4.5 0 0 0-3.4-4.4",
  settings: "M10 12.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Zm6.2-1.3.1-1.2-.1-1.2 1.6-1.3-1.6-2.8-2 .7a6 6 0 0 0-2-1.2L11.8 2.5H8.2l-.4 2a6 6 0 0 0-2 1.2l-2-.7-1.6 2.8L3.8 9l-.1 1 .1 1.2-1.6 1.3 1.6 2.8 2-.7a6 6 0 0 0 2 1.2l.4 2h3.6l.4-2a6 6 0 0 0 2-1.2l2 .7 1.6-2.8Z",
  view: "M2.5 10S5 4.5 10 4.5 17.5 10 17.5 10 15 15.5 10 15.5 2.5 10 2.5 10Zm7.5 2.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z",
  search: "M8.5 14.5a6 6 0 1 0 0-12 6 6 0 0 0 0 12Zm8 2-3.7-3.7",
  back: "M16 10H4m0 0 5-5m-5 5 5 5",
  exit: "M8 3.5H5a1.5 1.5 0 0 0-1.5 1.5v10A1.5 1.5 0 0 0 5 16.5h3m4.5-3 3.5-3.5-3.5-3.5M16 10H8",
} as const;

export const AdminIcon = ({ name }: { name: keyof typeof PATHS }) => (
  <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={PATHS[name]} />
  </svg>
);
