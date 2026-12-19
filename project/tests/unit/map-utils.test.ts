import { describe, expect, it, vi } from "vitest";
import {
  buildGoogleMapsEmbedUrl,
  triggerGoogleMapResize,
} from "@/lib/map-utils";

describe("map-utils", () => {
  describe("buildGoogleMapsEmbedUrl", () => {
    it("falls back to address query when rawMapValue is empty", () => {
      expect(buildGoogleMapsEmbedUrl("", "Hoan Kiem, Hanoi")).toBe(
        "https://maps.google.com/maps?q=Hoan%20Kiem%2C%20Hanoi&z=15&output=embed"
      );
    });

    it("encodes plain text addresses", () => {
      expect(buildGoogleMapsEmbedUrl("123 Le Loi, HCMC", "Fallback")).toBe(
        "https://maps.google.com/maps?q=123%20Le%20Loi%2C%20HCMC&z=15&output=embed"
      );
    });

    it("preserves existing embed URLs", () => {
      const url = "https://www.google.com/maps/embed?pb=!1m18!1m12";
      expect(buildGoogleMapsEmbedUrl(url, "Fallback")).toBe(url);
    });

    it("extracts ?q= parameter from Google Maps links", () => {
      expect(
        buildGoogleMapsEmbedUrl(
          "https://maps.google.com/?q=21.0285,105.8542",
          "Fallback"
        )
      ).toBe(
        "https://maps.google.com/maps?q=21.0285%2C105.8542&z=15&output=embed"
      );
    });

    it("extracts @lat,lng coordinates from full Google Maps URLs", () => {
      expect(
        buildGoogleMapsEmbedUrl(
          "https://www.google.com/maps/place/Hanoi/@21.0277644,105.8341598,15z/data=!3m1",
          "Fallback"
        )
      ).toBe(
        "https://maps.google.com/maps?q=21.0277644%2C105.8341598&z=15&output=embed"
      );
    });

    it("extracts place names from /maps/place/ URLs without coordinates", () => {
      expect(
        buildGoogleMapsEmbedUrl(
          "https://www.google.com/maps/place/Park+Hyatt+Tokyo/data=!4m2",
          "Fallback"
        )
      ).toBe(
        "https://maps.google.com/maps?q=Park%20Hyatt%20Tokyo&z=15&output=embed"
      );
    });

    it("uses fallback address for shortlinks that cannot be embedded via ?q=", () => {
      expect(
        buildGoogleMapsEmbedUrl("https://maps.app.goo.gl/abc123", "Da Nang, Vietnam")
      ).toBe(
        "https://maps.google.com/maps?q=Da%20Nang%2C%20Vietnam&z=15&output=embed"
      );
    });
  });

  describe("triggerGoogleMapResize", () => {
    it("triggers resize event and restores center", () => {
      const trigger = vi.fn();
      const setCenter = vi.fn();
      const map = { setCenter, getCenter: () => ({ lat: 1, lng: 2 }) };
      const maps = { event: { trigger } };

      triggerGoogleMapResize(map, maps, { lat: 21.0285, lng: 105.8542 });

      expect(trigger).toHaveBeenCalledWith(map, "resize");
      expect(setCenter).toHaveBeenCalledWith({ lat: 21.0285, lng: 105.8542 });
    });

    it("no-ops safely when map instance is unavailable", () => {
      expect(() => triggerGoogleMapResize(null, null)).not.toThrow();
    });
  });
});
