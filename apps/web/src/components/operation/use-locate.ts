import { reverseGeocode } from "@/lib/api";
import { useState } from "react";
import { toast } from "sonner";

export type LocationValue = { text: string; lat?: number; lng?: number };

const formatCoordinates = (lat: number, lng: number) =>
  `${lat.toFixed(5)}, ${lng.toFixed(5)}`;

const getPosition = () =>
  new Promise<GeolocationPosition>((resolve, reject) =>
    navigator.geolocation.getCurrentPosition(resolve, reject, {
      enableHighAccuracy: true,
      timeout: 15000,
      maximumAge: 60000,
    })
  );

/**
 * Device position turned into an address (coordinates as fallback).
 * Calls `onLocated` on success; errors are shown as toasts.
 */
export const useLocate = (onLocated: (value: LocationValue) => void) => {
  const [locating, setLocating] = useState(false);

  const locate = async () => {
    if (!("geolocation" in navigator)) {
      toast.error("Standort wird von diesem Gerät nicht unterstützt.");
      return;
    }
    setLocating(true);
    try {
      const { coords } = await getPosition();
      const lat = coords.latitude;
      const lng = coords.longitude;
      let text = formatCoordinates(lat, lng);
      try {
        const { address } = await reverseGeocode(lat, lng);
        if (address) text = address;
      } catch {
        // Keep the coordinates: still better than nothing.
        toast.error("Adresse nicht gefunden, Koordinaten übernommen.");
      }
      onLocated({ text, lat, lng });
    } catch (err) {
      const denied =
        err instanceof GeolocationPositionError &&
        err.code === err.PERMISSION_DENIED;
      toast.error(
        denied
          ? "Standortzugriff nicht erlaubt."
          : "Standort konnte nicht bestimmt werden."
      );
    } finally {
      setLocating(false);
    }
  };

  return { locate, locating };
};
