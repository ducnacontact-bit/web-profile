import Header from "../components/layout/Header";
import Hero from "../components/sections/Hero";
import Aboutme from "../components/sections/Aboutme";
import Services from "../components/sections/MyServices";
import LatestProjects from "../components/sections/LatestProjects";
import Resume from "../components/sections/Resume";
import Testimonials from "../components/sections/Testimonials";
import Blog from "../components/sections/Blog";
import Contact from "../components/sections/Contact";
import Footer from "../components/layout/Footer";
import { getHomeBlogPosts } from "@/lib/blog-public";
import { db } from "@/lib/db";
import { TESTIMONIALS_ENABLED_KEY, testimonialsEnabled } from "@/lib/site-preferences";

export const dynamic = "force-dynamic";

export default async function Home() {
  const [homeBlogPosts, testimonialsSetting, hero] = await Promise.all([
    getHomeBlogPosts(),

    db.setting.findUnique({ where: { key: TESTIMONIALS_ENABLED_KEY }, select: { value: true } }),
    db.heroSection.findFirst({
      select: {
        greeting: true, greetingEn: true, description: true, descriptionEn: true,
        roles: true, rolesEn: true, socials: true,
      },
    }),
  ]);
  return (
    <>
      <Header />
      <main>
        <Hero heroData={hero ?? {}} /> {/* Nền đậm: bg-[#111] */}
        <Aboutme /> {/* Nền nhạt: bg-[#161616] */}
        <Services /> {/* Nền đậm: bg-[#111] */}
        <LatestProjects />
        {/* Nền nhạt: bg-[#161616] */}
        <Resume /> {/* Nền đậm: bg-[#111] */}
        {testimonialsEnabled(testimonialsSetting?.value) && <Testimonials />}
        <Blog posts={homeBlogPosts} /> {/* Nền đậm: bg-[#111] */}
        <Contact /> {/* Nền nhạt: bg-[#161616] */}
      </main>
      <Footer /> {/* Nền đậm sâu: bg-[#0d0d0d] */}
    </>
  );
}
