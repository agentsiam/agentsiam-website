/** `2027-01-15` as `15/01/2027`. */
export const dayMonthYear = (iso: string): string => iso.slice(0, 10).split("-").reverse().join("/");
