// General information about farm credit. No interest rates, limits or promises:
// they change, and the bank decides. The app is not linked to any bank.
export const CREDIT_OPTIONS = [
  { id: "kcc", name: "Kisan Credit Card", about: "Short-term loan for seed, fertilizer and other costs of a season.", where: "Your bank, cooperative society or rural bank.", href: "https://www.myscheme.gov.in/schemes/kcc" },
  { id: "term", name: "Term loan", about: "Longer loan for a pump, machine or land work, repaid over years.", where: "Your bank or cooperative society.", href: "https://www.jansamarth.in/" },
  { id: "group", name: "Group loan", about: "Loan through a self-help or joint liability group. It can help tenants without land papers.", where: "Ask a bank branch or your gram panchayat.", href: "https://www.nabard.org/" },
  { id: "insurance", name: "Crop insurance (PMFBY)", about: "Not a loan. It can pay when a notified crop fails.", where: "Your bank, a common service centre or the official website, before the last date.", href: "https://pmfby.gov.in/" },
];

export const LOAN_QUESTIONS = [
  { id: "rate", text: "Ask for the interest rate per year, in writing." },
  { id: "subsidy", text: "Ask which interest subsidy you get if you repay on time." },
  { id: "fees", text: "Ask about every fee, including insurance added to the loan." },
  { id: "date", text: "Ask when each payment is due, and compare it with your harvest." },
  { id: "late", text: "Ask what happens if the crop fails or a payment is late." },
  { id: "papers", text: "Ask which papers to bring. Banks often want identity, address and land or lease papers, and photos." },
];

export const MONEY_HELP = [
  { href: "https://sachet.rbi.org.in/", name: "RBI Sachet", what: "Check or report a lender that looks illegal" },
  { href: "tel:1930", name: "1930", what: "Call at once if money is stolen online or by phone" },
];
