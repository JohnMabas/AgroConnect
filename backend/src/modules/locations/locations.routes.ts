/**
 * Phase 14: Locations Routes
 * Public read-only endpoints for the location hierarchy.
 * No authentication required — location data is not sensitive.
 */

import { Router } from "express";
import {
  getCountryHandler,
  getLGAHandler,
  getRegionHandler,
  listCountriesHandler,
  listLGAsHandler,
  listRegionsHandler,
} from "./locations.controller.js";

export function createLocationsRouter(): Router {
  const router = Router();

  // Countries
  router.get("/countries", listCountriesHandler);
  router.get("/countries/:countryId", getCountryHandler);
  router.get("/countries/:countryId/regions", listRegionsHandler);

  // Regions (states/FCT)
  router.get("/regions/:regionId", getRegionHandler);
  router.get("/regions/:regionId/lgas", listLGAsHandler);

  // LGAs
  router.get("/lgas/:lgaId", getLGAHandler);

  return router;
}
