import { ogAlt, ogImageFor } from "@/lib/og/pages";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const alt = ogAlt("/en/pilot-30-tage");

export default function Image() {
  return ogImageFor("/en/pilot-30-tage");
}
