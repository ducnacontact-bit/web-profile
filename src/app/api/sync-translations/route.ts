import { NextResponse } from "next/server";
import { db } from "../../../lib/db";
import { requireAdmin } from "../../../lib/admin-auth";
import { translateFieldsViToEn } from "../../../lib/auto-translate";

export async function POST() {
  const authError = await requireAdmin();
  if (authError) return authError;

  try {
    // 1. AboutSection
    const abouts = await db.aboutSection.findMany();
    for (const item of abouts) {
      const tr = await translateFieldsViToEn({
        paragraph1En: item.paragraph1,
        paragraph2En: item.paragraph2,
      });
      await db.aboutSection.update({
        where: { id: item.id },
        data: tr,
      });
    }

    // 2. Service
    const services = await db.service.findMany();
    for (const item of services) {
      const tr = await translateFieldsViToEn({
        titleEn: item.title,
        shortDescEn: item.shortDesc,
        fullDetailEn: item.fullDetail,
      });
      await db.service.update({
        where: { id: item.id },
        data: tr,
      });
    }

    // 3. Project
    const projects = await db.project.findMany();
    for (const item of projects) {
      const tr = await translateFieldsViToEn({
        titleEn: item.title,
        categoryEn: item.category,
        descEn: item.desc,
      });
      await db.project.update({
        where: { id: item.id },
        data: tr,
      });
    }

    // 4. HeroSection
    const heroes = await db.heroSection.findMany();
    for (const item of heroes) {
      const tr = await translateFieldsViToEn({
        greetingEn: item.greeting,
        rolesEn:
          typeof item.roles === "string"
            ? item.roles
            : JSON.stringify(item.roles ?? ""),
        descriptionEn: item.description,
      });
      await db.heroSection.update({
        where: { id: item.id },
        data: tr,
      });
    }

    // 5. Resume
    const resumes = await db.resume.findMany();
    for (const item of resumes) {
      const tr = await translateFieldsViToEn({
        typeEn: item.type,
        titleEn: item.title,
        descEn: item.desc,
        institutionEn: item.institution,
        roleEn: item.role,
      });
      await db.resume.update({
        where: { id: item.id },
        data: tr,
      });
    }

    // 6. Skill
    const skills = await db.skill.findMany();
    for (const item of skills) {
      const tr = await translateFieldsViToEn({
        nameEn: item.name,
        categoryEn: item.category,
      });
      await db.skill.update({
        where: { id: item.id },
        data: tr,
      });
    }

    // 7. Testimonial
    const testimonials = await db.testimonial.findMany();
    for (const item of testimonials) {
      const tr = await translateFieldsViToEn({
        roleEn: item.role,
        contentEn: item.content,
      });
      await db.testimonial.update({
        where: { id: item.id },
        data: tr,
      });
    }

    // 8. Stat
    const stats = await db.stat.findMany();
    for (const item of stats) {
      const tr = await translateFieldsViToEn({
        labelEn: item.label,
      });
      await db.stat.update({
        where: { id: item.id },
        data: tr,
      });
    }

    // 9. BlogPost
    const posts = await db.blogPost.findMany();
    for (const item of posts) {
      const tr = await translateFieldsViToEn({
        titleEn: item.title,
        excerptEn: item.excerpt,
        contentEn: item.content,
      });
      await db.blogPost.update({
        where: { id: item.id },
        data: tr,
      });
    }

    // 10. NavbarItem & Category & ContactInfo
    const navItems = await db.navbarItem.findMany();
    for (const item of navItems) {
      const tr = await translateFieldsViToEn({ titleEn: item.title });
      await db.navbarItem.update({ where: { id: item.id }, data: tr });
    }

    const categories = await db.category.findMany();
    for (const item of categories) {
      const tr = await translateFieldsViToEn({ nameEn: item.name });
      await db.category.update({ where: { id: item.id }, data: tr });
    }

    const contacts = await db.contactInfo.findMany();
    for (const item of contacts) {
      const tr = await translateFieldsViToEn({ addressEn: item.address });
      await db.contactInfo.update({ where: { id: item.id }, data: tr });
    }

    return NextResponse.json({
      message: "Đồng bộ bản dịch tiếng Anh thành công!",
    });
  } catch (error) {
    console.error("LỖI ĐỒNG BỘ BẢN DỊCH:", error);
    return NextResponse.json(
      { error: "Lỗi đồng bộ bản dịch", details: String(error) },
      { status: 500 },
    );
  }
}
