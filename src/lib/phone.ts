// No imports, so the browser can use it too.

/** "+91 98765-43210", "098765 43210" and so on, as the ten digits. */
export const tidyPhone = (v: string) => v.replace(/[\s()-]/g, "").replace(/^(\+91|91(?=\d{10}$)|0(?=\d{10}$))/, "");
