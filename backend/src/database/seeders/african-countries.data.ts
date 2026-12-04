export interface AfricanCountry {
  name: string;
  iso2: string;
  iso3: string;
  phone_code: string;
  default_currency: string;
  default_language: string;
  sort_order: number;
}

export const AFRICAN_COUNTRIES: AfricanCountry[] = [
  { name: "Algeria", iso2: "DZ", iso3: "DZA", phone_code: "213", default_currency: "DZD", default_language: "ar", sort_order: 2 },
  { name: "Angola", iso2: "AO", iso3: "AGO", phone_code: "244", default_currency: "AOA", default_language: "pt", sort_order: 3 },
  { name: "Benin", iso2: "BJ", iso3: "BEN", phone_code: "229", default_currency: "XOF", default_language: "fr", sort_order: 4 },
  { name: "Botswana", iso2: "BW", iso3: "BWA", phone_code: "267", default_currency: "BWP", default_language: "en", sort_order: 5 },
  { name: "Burkina Faso", iso2: "BF", iso3: "BFA", phone_code: "226", default_currency: "XOF", default_language: "fr", sort_order: 6 },
  { name: "Burundi", iso2: "BI", iso3: "BDI", phone_code: "257", default_currency: "BIF", default_language: "fr", sort_order: 7 },
  { name: "Cabo Verde", iso2: "CV", iso3: "CPV", phone_code: "238", default_currency: "CVE", default_language: "pt", sort_order: 8 },
  { name: "Cameroon", iso2: "CM", iso3: "CMR", phone_code: "237", default_currency: "XAF", default_language: "fr", sort_order: 9 },
  { name: "Central African Republic", iso2: "CF", iso3: "CAF", phone_code: "236", default_currency: "XAF", default_language: "fr", sort_order: 10 },
  { name: "Chad", iso2: "TD", iso3: "TCD", phone_code: "235", default_currency: "XAF", default_language: "fr", sort_order: 11 },
  { name: "Comoros", iso2: "KM", iso3: "COM", phone_code: "269", default_currency: "KMF", default_language: "ar", sort_order: 12 },
  { name: "Democratic Republic of the Congo", iso2: "CD", iso3: "COD", phone_code: "243", default_currency: "CDF", default_language: "fr", sort_order: 13 },
  { name: "Republic of the Congo", iso2: "CG", iso3: "COG", phone_code: "242", default_currency: "XAF", default_language: "fr", sort_order: 14 },
  { name: "Côte d'Ivoire", iso2: "CI", iso3: "CIV", phone_code: "225", default_currency: "XOF", default_language: "fr", sort_order: 15 },
  { name: "Djibouti", iso2: "DJ", iso3: "DJI", phone_code: "253", default_currency: "DJF", default_language: "fr", sort_order: 16 },
  { name: "Egypt", iso2: "EG", iso3: "EGY", phone_code: "20", default_currency: "EGP", default_language: "ar", sort_order: 17 },
  { name: "Equatorial Guinea", iso2: "GQ", iso3: "GNQ", phone_code: "240", default_currency: "XAF", default_language: "es", sort_order: 18 },
  { name: "Eritrea", iso2: "ER", iso3: "ERI", phone_code: "291", default_currency: "ERN", default_language: "ti", sort_order: 19 },
  { name: "Eswatini", iso2: "SZ", iso3: "SWZ", phone_code: "268", default_currency: "SZL", default_language: "en", sort_order: 20 },
  { name: "Ethiopia", iso2: "ET", iso3: "ETH", phone_code: "251", default_currency: "ETB", default_language: "am", sort_order: 21 },
  { name: "Gabon", iso2: "GA", iso3: "GAB", phone_code: "241", default_currency: "XAF", default_language: "fr", sort_order: 22 },
  { name: "The Gambia", iso2: "GM", iso3: "GMB", phone_code: "220", default_currency: "GMD", default_language: "en", sort_order: 23 },
  { name: "Ghana", iso2: "GH", iso3: "GHA", phone_code: "233", default_currency: "GHS", default_language: "en", sort_order: 24 },
  { name: "Guinea", iso2: "GN", iso3: "GIN", phone_code: "224", default_currency: "GNF", default_language: "fr", sort_order: 25 },
  { name: "Guinea-Bissau", iso2: "GW", iso3: "GNB", phone_code: "245", default_currency: "XOF", default_language: "pt", sort_order: 26 },
  { name: "Kenya", iso2: "KE", iso3: "KEN", phone_code: "254", default_currency: "KES", default_language: "en", sort_order: 27 },
  { name: "Lesotho", iso2: "LS", iso3: "LSO", phone_code: "266", default_currency: "LSL", default_language: "en", sort_order: 28 },
  { name: "Liberia", iso2: "LR", iso3: "LBR", phone_code: "231", default_currency: "LRD", default_language: "en", sort_order: 29 },
  { name: "Libya", iso2: "LY", iso3: "LBY", phone_code: "218", default_currency: "LYD", default_language: "ar", sort_order: 30 },
  { name: "Madagascar", iso2: "MG", iso3: "MDG", phone_code: "261", default_currency: "MGA", default_language: "fr", sort_order: 31 },
  { name: "Malawi", iso2: "MW", iso3: "MWI", phone_code: "265", default_currency: "MWK", default_language: "en", sort_order: 32 },
  { name: "Mali", iso2: "ML", iso3: "MLI", phone_code: "223", default_currency: "XOF", default_language: "fr", sort_order: 33 },
  { name: "Mauritania", iso2: "MR", iso3: "MRT", phone_code: "222", default_currency: "MRU", default_language: "ar", sort_order: 34 },
  { name: "Mauritius", iso2: "MU", iso3: "MUS", phone_code: "230", default_currency: "MUR", default_language: "en", sort_order: 35 },
  { name: "Morocco", iso2: "MA", iso3: "MAR", phone_code: "212", default_currency: "MAD", default_language: "ar", sort_order: 36 },
  { name: "Mozambique", iso2: "MZ", iso3: "MOZ", phone_code: "258", default_currency: "MZN", default_language: "pt", sort_order: 37 },
  { name: "Namibia", iso2: "NA", iso3: "NAM", phone_code: "264", default_currency: "NAD", default_language: "en", sort_order: 38 },
  { name: "Niger", iso2: "NE", iso3: "NER", phone_code: "227", default_currency: "XOF", default_language: "fr", sort_order: 39 },
  { name: "Nigeria", iso2: "NG", iso3: "NGA", phone_code: "234", default_currency: "NGN", default_language: "en", sort_order: 1 },
  { name: "Rwanda", iso2: "RW", iso3: "RWA", phone_code: "250", default_currency: "RWF", default_language: "rw", sort_order: 40 },
  { name: "São Tomé and Príncipe", iso2: "ST", iso3: "STP", phone_code: "239", default_currency: "STN", default_language: "pt", sort_order: 41 },
  { name: "Senegal", iso2: "SN", iso3: "SEN", phone_code: "221", default_currency: "XOF", default_language: "fr", sort_order: 42 },
  { name: "Seychelles", iso2: "SC", iso3: "SYC", phone_code: "248", default_currency: "SCR", default_language: "fr", sort_order: 43 },
  { name: "Sierra Leone", iso2: "SL", iso3: "SLE", phone_code: "232", default_currency: "SLL", default_language: "en", sort_order: 44 },
  { name: "Somalia", iso2: "SO", iso3: "SOM", phone_code: "252", default_currency: "SOS", default_language: "so", sort_order: 45 },
  { name: "South Africa", iso2: "ZA", iso3: "ZAF", phone_code: "27", default_currency: "ZAR", default_language: "en", sort_order: 46 },
  { name: "South Sudan", iso2: "SS", iso3: "SSD", phone_code: "211", default_currency: "SSP", default_language: "en", sort_order: 47 },
  { name: "Sudan", iso2: "SD", iso3: "SDN", phone_code: "249", default_currency: "SDG", default_language: "ar", sort_order: 48 },
  { name: "Tanzania", iso2: "TZ", iso3: "TZA", phone_code: "255", default_currency: "TZS", default_language: "sw", sort_order: 49 },
  { name: "Togo", iso2: "TG", iso3: "TGO", phone_code: "228", default_currency: "XOF", default_language: "fr", sort_order: 50 },
  { name: "Tunisia", iso2: "TN", iso3: "TUN", phone_code: "216", default_currency: "TND", default_language: "ar", sort_order: 51 },
  { name: "Uganda", iso2: "UG", iso3: "UGA", phone_code: "256", default_currency: "UGX", default_language: "en", sort_order: 52 },
  { name: "Zambia", iso2: "ZM", iso3: "ZMB", phone_code: "260", default_currency: "ZMW", default_language: "en", sort_order: 53 },
  { name: "Zimbabwe", iso2: "ZW", iso3: "ZWE", phone_code: "263", default_currency: "ZWL", default_language: "en", sort_order: 54 },
];

export const AFRICA_ISO2_CODES = AFRICAN_COUNTRIES.map((c) => c.iso2);
export const AFRICA_COUNTRY_COUNT = AFRICAN_COUNTRIES.length; // must be 54
