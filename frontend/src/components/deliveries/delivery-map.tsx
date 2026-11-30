"use client";

import { useEffect, useRef, useState } from "react";
import mapboxgl from "mapbox-gl";
import "mapbox-gl/dist/mapbox-gl.css";

export interface DeliveryMapProps {
  pickupLatitude: number | null;
  pickupLongitude: number | null;
  deliveryLatitude: number | null;
  deliveryLongitude: number | null;
  currentLatitude: number | null;
  currentLongitude: number | null;
  currentAccuracyMeters?: number | null;
  currentRecordedAt?: string | null;
  pickupLabel?: string;
  deliveryLabel?: string;
}

interface MapPoint {
  kind: "pickup" | "delivery" | "current";
  latitude: number;
  longitude: number;
  label: string;
  detail?: string;
}

interface RouteResult {
  coordinates: Array<[number, number]>;
  distance_meters: number;
  duration_seconds: number;
}

function popupContent(point: MapPoint): HTMLElement {
  const container = document.createElement("div");
  container.className = "space-y-1 text-deep-navy";
  const title = document.createElement("p");
  title.className = "text-sm font-bold";
  title.textContent = point.label;
  container.append(title);
  if (point.detail) {
    const detail = document.createElement("p");
    detail.className = "text-xs text-deep-navy/65";
    detail.textContent = point.detail;
    container.append(detail);
  }
  return container;
}

function markerElement(point: MapPoint): HTMLElement {
  const element = document.createElement("div");
  element.className = `delivery-map-marker delivery-map-marker--${point.kind}`;
  return element;
}

function formatRecordedAt(value: string | null | undefined): string {
  if (!value) return "Time not reported";
  try {
    return new Intl.DateTimeFormat("en-NG", {
      dateStyle: "medium",
      timeStyle: "short",
    }).format(new Date(value));
  } catch {
    return "Time not reported";
  }
}

function formatDistance(meters: number): string {
  if (!Number.isFinite(meters) || meters <= 0) return "";
  if (meters < 1000) return `${Math.round(meters)} m`;
  return `${(meters / 1000).toFixed(1)} km`;
}

function formatDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return "";
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  const remainder = minutes % 60;
  return remainder > 0 ? `${hours} hr ${remainder} min` : `${hours} hr`;
}

/**
 * Ask Mapbox for a driving route between two reported coordinates.
 * Returns null whenever routing is unavailable so the caller can fall back to
 * a plain guide line instead of inventing a route.
 */
async function fetchDirections(
  token: string,
  from: [number, number],
  to: [number, number],
  signal: AbortSignal,
): Promise<RouteResult | null> {
  const url =
    `https://api.mapbox.com/directions/v5/mapbox/driving/` +
    `${from[0]},${from[1]};${to[0]},${to[1]}` +
    `?overview=full&geometries=geojson&access_token=${encodeURIComponent(token)}`;

  const response = await fetch(url, { signal });
  if (!response.ok) return null;

  const payload = (await response.json()) as {
    routes?: Array<{
      distance?: number;
      duration?: number;
      geometry?: { coordinates?: unknown };
    }>;
  };
  const route = payload.routes?.[0];
  const raw = route?.geometry?.coordinates;
  if (!Array.isArray(raw) || raw.length < 2) return null;

  const coordinates: Array<[number, number]> = [];
  for (const entry of raw) {
    if (!Array.isArray(entry) || entry.length < 2) continue;
    const longitude = Number(entry[0]);
    const latitude = Number(entry[1]);
    if (!Number.isFinite(longitude) || !Number.isFinite(latitude)) continue;
    coordinates.push([longitude, latitude]);
  }
  if (coordinates.length < 2) return null;

  return {
    coordinates,
    distance_meters: Number(route?.distance),
    duration_seconds: Number(route?.duration),
  };
}

export function DeliveryMap({
  pickupLatitude,
  pickupLongitude,
  deliveryLatitude,
  deliveryLongitude,
  currentLatitude,
  currentLongitude,
  currentAccuracyMeters = null,
  currentRecordedAt = null,
  pickupLabel = "Pickup location",
  deliveryLabel = "Delivery location",
}: DeliveryMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<mapboxgl.Map | null>(null);
  const markersRef = useRef<mapboxgl.Marker[]>([]);
  const [mapError, setMapError] = useState("");
  const [route, setRoute] = useState<RouteResult | null>(null);
  const [routingUnavailable, setRoutingUnavailable] = useState(false);

  const token = process.env.NEXT_PUBLIC_MAPBOX_TOKEN?.trim();
  const hasCoordinates =
    pickupLatitude !== null &&
    pickupLongitude !== null &&
    deliveryLatitude !== null &&
    deliveryLongitude !== null;

  useEffect(() => {
    if (!token || !hasCoordinates || !containerRef.current) return;

    setMapError("");
    setRoute(null);
    setRoutingUnavailable(false);
    mapboxgl.accessToken = token;

    const map = new mapboxgl.Map({
      container: containerRef.current,
      style: "mapbox://styles/mapbox/streets-v12",
      center: [pickupLongitude as number, pickupLatitude as number],
      zoom: 12,
      attributionControl: true,
    });
    mapRef.current = map;
    map.addControl(new mapboxgl.NavigationControl({ visualizePitch: false }), "top-right");
    map.addControl(new mapboxgl.ScaleControl({ maxWidth: 120 }), "bottom-left");

    const points: MapPoint[] = [
      {
        kind: "pickup",
        latitude: pickupLatitude as number,
        longitude: pickupLongitude as number,
        label: pickupLabel,
      },
      {
        kind: "delivery",
        latitude: deliveryLatitude as number,
        longitude: deliveryLongitude as number,
        label: deliveryLabel,
      },
    ];

    if (currentLatitude !== null && currentLongitude !== null) {
      points.push({
        kind: "current",
        latitude: currentLatitude,
        longitude: currentLongitude,
        label: "Last known transporter position",
        detail: `Reported ${formatRecordedAt(currentRecordedAt)}${
          currentAccuracyMeters !== null
            ? ` · Accuracy ${Math.round(currentAccuracyMeters)} m`
            : ""
        }`,
      });
    }

    const controller = new AbortController();
    let disposed = false;

    map.on("load", () => {
      void (async () => {
        const pickup: [number, number] = [
          pickupLongitude as number,
          pickupLatitude as number,
        ];
        const destination: [number, number] = [
          deliveryLongitude as number,
          deliveryLatitude as number,
        ];

        let geometry: Array<[number, number]> = [pickup, destination];
        let routeResult: RouteResult | null = null;
        const routingTimeout = window.setTimeout(() => controller.abort(), 8_000);
        try {
          routeResult = await fetchDirections(
            token,
            pickup,
            destination,
            controller.signal,
          );
        } catch {
          routeResult = null;
        } finally {
          window.clearTimeout(routingTimeout);
        }
        if (disposed) return;

        if (routeResult) {
          geometry = routeResult.coordinates;
          setRoute(routeResult);
          setRoutingUnavailable(false);
        } else {
          setRoutingUnavailable(true);
        }

        map.addSource("delivery-route", {
          type: "geojson",
          data: {
            type: "Feature",
            properties: {},
            geometry: { type: "LineString", coordinates: geometry },
          },
        });
        map.addLayer({
          id: "delivery-route-line",
          type: "line",
          source: "delivery-route",
          layout: { "line-cap": "round", "line-join": "round" },
          paint: {
            "line-color": "#176B45",
            "line-width": 4,
            "line-opacity": 0.75,
          },
        });

        for (const point of points) {
          const marker = new mapboxgl.Marker({ element: markerElement(point) })
            .setLngLat([point.longitude, point.latitude])
            .setPopup(
              new mapboxgl.Popup({ offset: 24 }).setDOMContent(popupContent(point)),
            )
            .addTo(map);
          markersRef.current.push(marker);
        }

        const bounds = new mapboxgl.LngLatBounds();
        for (const point of points) bounds.extend([point.longitude, point.latitude]);
        if (routeResult) {
          for (const coordinate of routeResult.coordinates) bounds.extend(coordinate);
        }
        map.fitBounds(bounds, { padding: 64, maxZoom: 14, duration: 0 });
      })();
    });

    map.on("error", (event) => {
      setMapError(event.error?.message ?? "The map could not be loaded.");
    });

    return () => {
      disposed = true;
      controller.abort();
      markersRef.current.forEach((marker) => marker.remove());
      markersRef.current = [];
      map.remove();
      mapRef.current = null;
    };
  }, [
    token,
    hasCoordinates,
    pickupLatitude,
    pickupLongitude,
    deliveryLatitude,
    deliveryLongitude,
    currentLatitude,
    currentLongitude,
    currentAccuracyMeters,
    currentRecordedAt,
    pickupLabel,
    deliveryLabel,
  ]);

  if (!token) {
    return (
      <div className="flex min-h-72 flex-col items-center justify-center rounded-xl border border-dashed border-deep-navy/20 bg-soft-bg px-6 text-center">
        <p className="font-heading text-sm font-bold text-deep-navy">
          Map is awaiting configuration
        </p>
        <p className="mt-2 max-w-md text-sm text-deep-navy/55">
          Add a restricted public Mapbox token as{" "}
          <code className="rounded bg-white px-1.5 py-0.5 text-xs">
            NEXT_PUBLIC_MAPBOX_TOKEN
          </code>{" "}
          to display delivery coordinates.
        </p>
      </div>
    );
  }

  if (!hasCoordinates) {
    return (
      <div className="flex min-h-72 flex-col items-center justify-center rounded-xl border border-dashed border-deep-navy/20 bg-soft-bg px-6 text-center">
        <p className="font-heading text-sm font-bold text-deep-navy">
          Coordinates are not available
        </p>
        <p className="mt-2 max-w-md text-sm text-deep-navy/55">
          This delivery has text addresses only, so no map points can be shown.
        </p>
      </div>
    );
  }

  const distance = route ? formatDistance(route.distance_meters) : "";
  const duration = route ? formatDuration(route.duration_seconds) : "";

  return (
    <div className="space-y-2">
      <div ref={containerRef} className="h-80 w-full rounded-xl" />
      <div className="flex flex-wrap items-start justify-between gap-2">
        <p className="max-w-xl text-xs text-deep-navy/45">
          {route
            ? "Road route and travel time come from the Mapbox Directions API for the reported coordinates."
            : routingUnavailable
              ? "Road routing is unavailable right now, so a straight guide line connects the reported points."
              : "Calculating the road route…"}
        </p>
        {route && (distance || duration) ? (
          <p className="rounded-lg bg-soft-bg px-3 py-1.5 text-xs font-semibold text-deep-navy/70">
            {distance}
            {distance && duration ? " · " : ""}
            {duration ? `about ${duration} by road` : ""}
          </p>
        ) : null}
      </div>
      {mapError && (
        <p role="alert" className="text-xs text-red-600">
          {mapError}
        </p>
      )}
    </div>
  );
}
