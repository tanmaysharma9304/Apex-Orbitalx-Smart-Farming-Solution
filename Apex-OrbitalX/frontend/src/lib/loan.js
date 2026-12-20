// Loan cost: plain arithmetic on the numbers a farmer gets from a lender.
// No interest rate is suggested: rates and subsidies change and depend on the bank.
export const LOAN_FIELDS = [
  { id: "amount", label: "Loan amount", unit: "₹", max: 1e8 },
  { id: "rate", label: "Interest rate", unit: "% per year", max: 100, zero: true },
  { id: "months", label: "Time to repay", unit: "months", max: 360, whole: true },
];
// [value, English label]
export const REPAY = [["end", "All at once, at the end"], ["monthly", "Every month"]];

export function parseLoan(raw) {
  const errors = {};
  const values = {};
  for (const f of LOAN_FIELDS) {
    const text = String(raw?.[f.id] ?? "").trim();
    const n = Number(text);
    const ok = text !== "" && Number.isFinite(n) && n <= f.max && (f.zero ? n >= 0 : n > 0) && (!f.whole || Number.isInteger(n));
    if (ok) values[f.id] = n;
    else errors[f.id] = true;
  }
  return { errors, values, ready: Object.keys(errors).length === 0 };
}

// "end": simple interest, paid with the loan in one payment.
// "monthly": equal monthly payments on the falling balance (the usual EMI).
export function loanCost({ amount, rate, months }, repay) {
  if (repay === "monthly") {
    const r = rate / 1200;
    const payment = r === 0 ? amount / months : (amount * r) / (1 - (1 + r) ** -months);
    return { payment, payments: months, total: payment * months, interest: payment * months - amount };
  }
  const interest = (amount * rate * months) / 1200;
  return { payment: amount + interest, payments: 1, total: amount + interest, interest };
}
