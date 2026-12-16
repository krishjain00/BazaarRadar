export const DEFAULT_LOCATION = {
  label: "Malviya Nagar, Jaipur",
  lat: 26.8549,
  lng: 75.8243,
  radiusKm: 5,
} as const;

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function isUuid(value: string | undefined | null): boolean {
  if (!value) return false;
  return UUID_REGEX.test(value.trim());
}