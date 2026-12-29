import { NextResponse } from "next/server";
import { db } from "../../../../lib/db";
import { requireAdmin } from "../../../../lib/admin-auth";
import { translateViToEn } from "../../../../lib/auto-translate";
import { hasBlogContent, rewriteInlineBlogImages, sanitizeBlogContent } from "../../../../lib/blog-html";
import { isHomePinnedBlogPost } from "@/lib/blog-pins-server";
import { getBlogSlugMap } from "@/lib/blog-slugs-server";
import { BLOG_SLUG_KEY_PREFIX, blogSlugHistoryKey, blogSlugKey, slugifyBlogTitle } from "@/lib/blog-slugs";
import { blogTitleSizeKey, parseBlogTitleSize } from "@/lib/blog-title-size";

async function resolveTranslation(
  currentValue: string,
  previousValue: string | null | undefined,
  previousEn: string | null | undefined,
): Promise<string> {
  if (!currentValue.trim()) {
    return "";
  }

  const prevVi = previousValue ?? "";
  if (currentValue !== prevVi || !previousEn) {
    return await translateViToEn(currentValue);
  }

  return previousEn;
}

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const postId = Number(id);
  if (!Number.isSafeInteger(postId) || postId < 1) {
    return NextResponse.json({ error: "ID không hợp lệ" }, { status: 400 });
  }

  try {
    if (new URL(request.url).searchParams.get("view") === "admin") {
      const authError = await requireAdmin();
      if (authError) return authError;
      const [post, slugMap, titleSizeSetting] = await Promise.all([
        db.blogPost.findUnique({ where: { id: postId } }),
        getBlogSlugMap(),
        db.setting.findUnique({ where: { key: blogTitleSizeKey(postId) }, select: { value: true } }),
      ]);
      return post ? NextResponse.json({ ...post, slug: slugMap.get(post.id) || "", titleSize: parseBlogTitleSize(titleSizeSetting?.value) }) : NextResponse.json({ error: "Không tìm thấy bài viết" }, { status: 404 });
    }

    const [post, slugMap, titleSizeSetting] = await Promise.all([db.blogPost.findFirst({
      where: { id: postId, published: true },
      select: {
        id: true,
        title: true,
        titleEn: true,
        excerpt: true,
        excerptEn: true,
        content: true,
        contentEn: true,
        createdAt: true,
      },
    }), getBlogSlugMap(), db.setting.findUnique({ where: { key: blogTitleSizeKey(postId) }, select: { value: true } })]);
    if (!post) {
      return NextResponse.json({ error: "Không tìm thấy bài viết" }, { status: 404 });
    }
    return NextResponse.json({
      ...post,
      slug: slugMap.get(post.id) || "",
      titleSize: parseBlogTitleSize(titleSizeSetting?.value),
      content: rewriteInlineBlogImages(post.content, post.id, "vi"),
      contentEn: rewriteInlineBlogImages(post.contentEn, post.id, "en"),
      image: `/api/blog/image/${post.id}`,
    });
  } catch (error) {
    console.error("GET /api/blog/[id] error:", error);
    return NextResponse.json({ error: "Không thể tải bài viết" }, { status: 500 });
  }
}

// PUT: Cập nhật bài viết blog theo ID
export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const authError = await requireAdmin();
  if (authError) return authError;

  try {
    const resolvedParams = await params;
    const id = Number(resolvedParams.id);

    if (isNaN(id)) {
      return NextResponse.json({ error: "ID không hợp lệ" }, { status: 400 });
    }

    const existingPost = await db.blogPost.findUnique({
      where: { id },
    });

    if (!existingPost) {
      return NextResponse.json(
        { error: "Không tìm thấy bài viết" },
        { status: 404 },
      );
    }

    const body = await request.json();
    const titleSize = body.titleSize === undefined
      ? parseBlogTitleSize((await db.setting.findUnique({ where: { key: blogTitleSizeKey(id) }, select: { value: true } }))?.value)
      : parseBlogTitleSize(body.titleSize);
    if (body.titleSize !== undefined && body.titleSize !== null && body.titleSize !== "" && titleSize === null) {
      return NextResponse.json({ error: "Cỡ chữ tiêu đề phải từ 24 đến 80 px." }, { status: 400 });
    }
    const title = String(body.title ?? existingPost.title).trim();
    const excerpt = String(body.excerpt ?? existingPost.excerpt).trim();
    const image = String(body.image ?? existingPost.image).trim();
    const content = sanitizeBlogContent(
      body.content !== undefined
        ? String(body.content ?? "").trim()
        : (existingPost.content ?? ""),
    );
    const published = typeof body.published === "boolean"
      ? body.published
      : existingPost.published;

    if (!published && await isHomePinnedBlogPost(id)) {
      return NextResponse.json({ error: "Bài đang ghim trên trang chủ. Hãy thay bài ghim trước khi chuyển về nháp." }, { status: 409 });
    }

    if (!title || (published && (!excerpt || !image || !hasBlogContent(content)))) {
      return NextResponse.json(
        { error: "Cần có tiêu đề; để đăng bài, hãy thêm mô tả, ảnh bìa và nội dung." },
        { status: 400 },
      );
    }

    const slugMap = await getBlogSlugMap();
    const previousSlug = slugMap.get(id) || slugifyBlogTitle(existingPost.title);
    const slug = slugifyBlogTitle(String(body.slug ?? previousSlug).trim() || title);
    if ([...slugMap].some(([postId, existingSlug]) => postId !== id && existingSlug === slug)) {
      return NextResponse.json({ error: "Đường dẫn SEO đã được sử dụng. Hãy chọn tên khác." }, { status: 409 });
    }
    const oldSlugOwner = await db.setting.findUnique({ where: { key: blogSlugHistoryKey(slug) }, select: { value: true } });
    if (oldSlugOwner && Number(oldSlugOwner.value) !== id) {
      return NextResponse.json({ error: "Đường dẫn SEO này thuộc về bài viết khác." }, { status: 409 });
    }
    const savedSlugOwners = await db.setting.findMany({ where: { key: { startsWith: BLOG_SLUG_KEY_PREFIX }, value: slug }, select: { key: true } });
    if (savedSlugOwners.some((setting) => setting.key !== blogSlugKey(id))) {
      return NextResponse.json({ error: "Đường dẫn SEO này thuộc về bài viết khác." }, { status: 409 });
    }

    const titleEn = await resolveTranslation(
      title,
      existingPost.title,
      existingPost.titleEn,
    );
    const excerptEn = await resolveTranslation(
      excerpt,
      existingPost.excerpt,
      existingPost.excerptEn,
    );
    const contentEn = sanitizeBlogContent(body.contentEn !== undefined
      ? String(body.contentEn ?? "").trim()
      : existingPost.contentEn || "") || null;

    const updatedPost = await db.$transaction(async (tx) => {
      const updatedPost = await tx.blogPost.update({
        where: { id },
        data: {
          title,
          titleEn: String(body.titleEn ?? "").trim() || titleEn,
          excerpt,
          excerptEn: String(body.excerptEn ?? "").trim() || excerptEn,
          image,
          content,
          contentEn,
          published,
        },
      });
      await tx.setting.upsert({
        where: { key: blogSlugKey(id) },
        update: { value: slug },
        create: { key: blogSlugKey(id), value: slug },
      });
      if (body.titleSize !== undefined) {
        if (titleSize === null) {
          await tx.setting.deleteMany({ where: { key: blogTitleSizeKey(id) } });
        } else {
          await tx.setting.upsert({
            where: { key: blogTitleSizeKey(id) },
            update: { value: String(titleSize) },
            create: { key: blogTitleSizeKey(id), value: String(titleSize) },
          });
        }
      }
      if (slug !== previousSlug) {
        await tx.setting.upsert({
          where: { key: blogSlugHistoryKey(previousSlug) },
          update: { value: String(id) },
          create: { key: blogSlugHistoryKey(previousSlug), value: String(id) },
        });
      }
      return updatedPost;
    });

    return NextResponse.json({
      id: updatedPost.id,
      slug,
      titleSize,
      titleEn: updatedPost.titleEn,
      excerptEn: updatedPost.excerptEn,
      published: updatedPost.published,
    });
  } catch (error) {
    console.error("Lỗi cập nhật blog:", error);
    return NextResponse.json(
      { error: "Lỗi server khi cập nhật bài viết" },
      { status: 500 },
    );
  }
}

// DELETE: Xóa bài viết blog theo ID
export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const authError = await requireAdmin();
  if (authError) return authError;

  try {
    const resolvedParams = await params;
    const id = Number(resolvedParams.id);

    if (isNaN(id)) {
      return NextResponse.json({ error: "ID không hợp lệ" }, { status: 400 });
    }

    if (await isHomePinnedBlogPost(id)) {
      return NextResponse.json({ error: "Bài đang ghim trên trang chủ. Hãy thay bài ghim trước khi xóa." }, { status: 409 });
    }

    await db.$transaction(async (tx) => {
      await tx.blogPost.delete({ where: { id } });
      await tx.setting.deleteMany({ where: { key: blogTitleSizeKey(id) } });
    });

    return NextResponse.json({
      success: true,
      message: "Đã xóa bài viết thành công",
    });
  } catch (error) {
    console.error("Lỗi khi xóa blog:", error);
    return NextResponse.json(
      { error: "Lỗi server khi xóa bài viết" },
      { status: 500 },
    );
  }
}
