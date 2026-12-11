import { Hono } from "hono";
import { requireAuth } from "../middleware/auth.ts";
import { apiError } from "../lib/http.ts";
import type { AppEnv } from "../types.ts";

/**
 * Reverse geocoding (coordinates → address) via the Google Geocoding API.
 * Proxied so the API key stays on the server; signed-in users only.
 */
const app = new Hono<AppEnv>();

app.use("*", requireAuth);

type GeocodeResponse = {
  status: string;
  error_message?: string;
  results: { formatted_address: string; types: string[] }[];
};

app.get("/reverse", async (c) => {
  const lat = Number(c.req.query("lat"));
  const lng = Number(c.req.query("lng"));
  if (
    !Number.isFinite(lat) ||
    !Number.isFinite(lng) ||
    Math.abs(lat) > 90 ||
    Math.abs(lng) > 180
  ) {
    return apiError(c, 400, "invalid_coordinates", "Ungültige Koordinaten.");
  }

  const key = c.env.GOOGLE_MAPS_API_KEY;
  if (!key) {
    return apiError(
      c,
      503,
      "geocoding_unavailable",
      "Adresssuche ist nicht eingerichtet."
    );
  }

  const url = new URL("https://maps.googleapis.com/maps/api/geocode/json");
  url.searchParams.set("latlng", `${lat},${lng}`);
  url.searchParams.set("language", "de");
  url.searchParams.set("region", "de");
  url.searchParams.set("key", key);

  const res = await fetch(url);
  const data = (await res.json().catch(() => null)) as GeocodeResponse | null;

  if (!res.ok || !data || (data.status !== "OK" && data.status !== "ZERO_RESULTS")) {
    console.error("Geocoding failed:", res.status, data?.status, data?.error_message);
    return apiError(c, 502, "geocoding_failed", "Adresse konnte nicht ermittelt werden.");
  }

  // Prefer a street address over areas (postal code, city, …).
  const result =
    data.results.find((r) =>
      r.types.some((t) => t === "street_address" || t === "premise")
    ) ??
    data.results.find((r) => r.types.includes("route")) ??
    data.results[0];

  return c.json({
    address: result?.formatted_address.replace(/, (Deutschland|Germany)$/, "") ?? null,
  });
});

export default app;
