/**
 * Phase 14: Locations Controller
 */

import type { NextFunction, Request, Response } from "express";
import {
  listCountries,
  listRegions,
  listLGAs,
  getCountry,
  getRegion,
  getLGA,
} from "./locations.service.js";

function handleError(error: unknown, res: Response, next: NextFunction): void {
  const e = error as Error & { code?: string };
  if (e.code === "NOT_FOUND") {
    res.status(404).json({ success: false, error: { message: e.message } });
    return;
  }
  next(error);
}

// GET /api/locations/countries
export async function listCountriesHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const onlySupported = req.query.supported === "true";
    const data = await listCountries(onlySupported);
    // Cache-Control: location data is static
    res.setHeader("Cache-Control", "public, max-age=3600");
    res.json({ success: true, data });
  } catch (error) {
    handleError(error, res, next);
  }
}

// GET /api/locations/countries/:countryId
export async function getCountryHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const data = await getCountry(String(req.params.countryId));
    res.setHeader("Cache-Control", "public, max-age=3600");
    res.json({ success: true, data });
  } catch (error) {
    handleError(error, res, next);
  }
}

// GET /api/locations/countries/:countryId/regions
export async function listRegionsHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const search = typeof req.query.search === "string" ? req.query.search : undefined;
    const data = await listRegions(String(req.params.countryId), search);
    res.setHeader("Cache-Control", "public, max-age=3600");
    res.json({ success: true, data });
  } catch (error) {
    handleError(error, res, next);
  }
}

// GET /api/locations/regions/:regionId
export async function getRegionHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const data = await getRegion(String(req.params.regionId));
    res.setHeader("Cache-Control", "public, max-age=3600");
    res.json({ success: true, data });
  } catch (error) {
    handleError(error, res, next);
  }
}

// GET /api/locations/regions/:regionId/lgas
export async function listLGAsHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const search = typeof req.query.search === "string" ? req.query.search : undefined;
    const data = await listLGAs(String(req.params.regionId), search);
    res.setHeader("Cache-Control", "public, max-age=3600");
    res.json({ success: true, data });
  } catch (error) {
    handleError(error, res, next);
  }
}

// GET /api/locations/lgas/:lgaId
export async function getLGAHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const data = await getLGA(String(req.params.lgaId));
    res.setHeader("Cache-Control", "public, max-age=3600");
    res.json({ success: true, data });
  } catch (error) {
    handleError(error, res, next);
  }
}
