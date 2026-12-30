import type { Metadata } from "next";
import { KromaticShop } from "./kromatic-shop";
import { PageViewBeacon } from "@/app/(marketing)/_components/page-view-beacon";

export const metadata: Metadata = {
  title: { absolute: "Kromatic Austria · Kollektion" },
  description: "Taschen, Gürtel, Stiefel und Accessoires aus Leder, Samt und Kunstfell. Die Kollektion ist in Vorbereitung: Melde dein Interesse an.",
  robots: { index: false, follow: false },
};

export default function KromaticPage() {
  return (
    <>
      <KromaticShop />
      <PageViewBeacon slug="kromatic" />
    </>
  );
}
