import { ogAlt, ogImageFor } from "@/lib/og/pages";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const alt = ogAlt("/N2/eventvideo");

export default function Image() {
  return ogImageFor("/N2/eventvideo");
}
