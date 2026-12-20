// How each crop is sold. General facts only: no prices. Support prices change
// every season, so the app names the type and links to the official source.
export const COMMODITIES = {
  Paddy: { support: "Minimum Support Price (MSP)", buyers: "Rice mills, APMC market traders and government purchase centres when open." },
  Wheat: { support: "Minimum Support Price (MSP)", buyers: "APMC market traders, flour mills and local buyers." },
  Sugarcane: { support: "Fair and Remunerative Price (FRP)", buyers: "Sugar mills, usually by agreement before cutting." },
};

export const PRICE_SITES = [
  { href: "https://agmarknet.gov.in/", name: "Agmarknet", what: "Daily market prices from the Government of India" },
  { href: "https://krishimaratavahini.karnataka.gov.in/", name: "Krishi Marata Vahini", what: "Market prices from the Government of Karnataka" },
  { href: "https://cacp.da.gov.in/", name: "CACP", what: "Official support price for each season" },
];
