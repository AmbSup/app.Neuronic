import { getBlogPost } from "../../../_lib/blog-posts";
import { icons } from "@/lib/og/icons";
import { renderOgImage } from "@/lib/og/render";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const alt = "Neuronic Blog";

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const post = getBlogPost(slug);
  return renderOgImage({
    eyebrow: "Blog",
    title: post?.en.title ?? "Neuronic Blog",
    icon: icons.Newspaper,
    accent: "#14B8A6",
  });
}
