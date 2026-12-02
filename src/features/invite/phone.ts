/** Indian mobile: 10 digits starting 6–9 (after normalisePhone strips +91, spaces and dashes). */
export const isIndianMobile = (digits: string) => /^[6-9]\d{9}$/.test(digits);
