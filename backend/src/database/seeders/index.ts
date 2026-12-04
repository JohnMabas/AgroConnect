import * as initialRoles from "./20261102000001-initial-roles.js";
import * as produceCatalogue from "./20261104000001-produce-catalogue.js";
import * as nigeriaLocations from "./20261204100001-nigeria-locations.js";
import * as africanCountries from "./20261204200001-african-countries.js";
import * as locationCoverageInit from "./20261204200002-location-coverage-init.js";

export const seeders = [
  { name: "20261102000001-initial-roles", ...initialRoles },
  { name: "20261104000001-produce-catalogue", ...produceCatalogue },
  { name: "20261204100001-nigeria-locations", ...nigeriaLocations },
  { name: "20261204200001-african-countries", ...africanCountries },
  { name: "20261204200002-location-coverage-init", ...locationCoverageInit },
];
