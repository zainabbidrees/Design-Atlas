/* EOP offsets — "EOP + 10 Days", "EOP + 1 Month + 3 Days", "EOP - 11 Months - 10 Days".
   One builder and one reader, shared by Settings (deadline models, payment deadlines)
   and the Step 2 edit pop-up, so a rule typed in either place reads the same. */

/* Build the EOP offset string from a count of months and days. When there are no
   months, the months term is dropped. `before` flips the sign on BOTH terms: the
   whole offset falls before the end of the period. */
export function formatEopOffset(months: number, days: number, before = false): string {
  const sign = before ? "-" : "+";
  if (months === 0) return `EOP ${sign} ${days} Days`;
  return `EOP ${sign} ${months} Month${months === 1 ? "" : "s"} ${sign} ${days} Days`;
}

/* Pull the month/day counts (and the before-EOP flag) back out of an EOP offset
   string. Anything that isn't a plain months/days offset (e.g. "EOP + 15 Working
   Days") comes back as empty boxes. */
export function parseEopOffset(value: string): { months: string; days: string; before: boolean } {
  const m = value.match(/^EOP\s*([+-])\s*(?:(\d+)\s*Months?\s*[+-]\s*)?(\d+)\s*Days?\s*$/i);
  if (!m) return { months: "", days: "", before: false };
  return { months: m[2] ?? "", days: m[3] ?? "", before: m[1] === "-" };
}
