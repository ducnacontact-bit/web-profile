import type { Metadata } from "next";
import Header from "@/components/layout/Header";
import Footer from "@/components/layout/Footer";
import BlogIndex from "@/components/blog/BlogIndex";

export const metadata: Metadata = {
  title: "Blog | Nguyễn Đức",
  description: "Các bài viết mới nhất của Nguyễn Đức.",
};

export default function BlogPage() {
  return (
    <>
      <Header />
      <BlogIndex />
      <Footer />
    </>
  );
}
