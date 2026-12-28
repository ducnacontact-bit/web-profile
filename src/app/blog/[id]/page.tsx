import type { Metadata } from "next";
import Header from "@/components/layout/Header";
import Footer from "@/components/layout/Footer";
import BlogDetail from "@/components/blog/BlogDetail";

export const metadata: Metadata = {
  title: "Bài viết | Nguyễn Đức",
};

export default async function BlogDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  return (
    <>
      <Header />
      <BlogDetail id={id} />
      <Footer />
    </>
  );
}
