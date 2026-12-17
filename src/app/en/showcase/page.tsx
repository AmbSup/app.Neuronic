import type { Metadata } from "next";
import { ShowcasePageInner } from "../../showcase/page";

export const metadata: Metadata = {
  title: "Showcase: Live examples of our AI funnels",
  description:
    "Try real AI funnels with AI phone calls for sales and recruiting — open a funnel, click through and leave feedback.",
};

export const dynamic = "force-dynamic";
export const revalidate = 60;

export default async function EnShowcasePage() {
  return <ShowcasePageInner lang="en" />;
}
