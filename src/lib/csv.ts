// A spreadsheet file for download. No server imports, so the unit tests can run it.

/**
 * Rows to CSV text. A text cell that starts with = + - or @ would run as a formula when the file is opened in a
 * spreadsheet, and customers choose their own names and addresses, so such cells get a ' in front.
 */
export function csv(rows: (string | number)[][]) {
  const cell = (v: string | number) => {
    const text = typeof v === "string" && /^[=+\-@\t\r]/.test(v) ? `'${v}` : String(v);
    return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
  };
  return rows.map((r) => r.map(cell).join(",")).join("\r\n") + "\r\n";
}
