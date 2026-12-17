import { ogAlt, ogImageFor } from "@/lib/og/pages";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const alt = ogAlt("/ki-schulung");

export default function Image() {
  return ogImageFor("/ki-schulung");
}
