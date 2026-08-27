import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";

/**
 * One post, straight from the API. The body is HTML authored in the admin's
 * rich-text editor — admin-only authorship is what makes rendering it
 * verbatim acceptable.
 */

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000/api";

// ICU's az-AZ long months render as "M08" (see the blog index) — spelled out.
const AZ_MONTHS = [
  "yanvar", "fevral", "mart", "aprel", "may", "iyun",
  "iyul", "avqust", "sentyabr", "oktyabr", "noyabr", "dekabr",
];

type Post = {
  slug: string;
  title: string;
  excerpt: string | null;
  body: string;
  published_at: string;
};

async function fetchPost(slug: string): Promise<Post | null> {
  try {
    const res = await fetch(`${API_URL}/public/posts/${encodeURIComponent(slug)}`, {
      next: { revalidate: 300 },
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { post: Post };

    return data.post;
  } catch {
    return null;
  }
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const post = await fetchPost(slug);
  if (!post) {
    return { title: "Yazı tapılmadı – Jabish" };
  }

  return {
    title: `${post.title} – Jabish`,
    description: post.excerpt ?? undefined,
    alternates: { canonical: `/blog/${post.slug}` },
  };
}

export default async function BlogPostPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const post = await fetchPost(slug);
  if (!post) notFound();

  const d = new Date(post.published_at);

  return (
    <article className="mx-auto max-w-2xl px-4 py-12 sm:py-16">
      <Link
        href="/blog"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-brand-600 hover:text-brand-700"
      >
        <ArrowLeft size={14} />
        Bloq
      </Link>

      <h1 className="mt-4 text-3xl font-bold tracking-tight text-slate-900">{post.title}</h1>
      <p className="mt-2 text-sm text-slate-400">
        {d.getDate()} {AZ_MONTHS[d.getMonth()]} {d.getFullYear()}
      </p>

      {/* The editor emits plain semantic HTML (p, h2/h3, ul/ol, table, a);
          these selectors give it article typography without a plugin. */}
      <div
        className="post-body mt-8 text-[15px] leading-relaxed text-slate-700 [&_a]:text-brand-600 [&_a]:underline [&_blockquote]:border-l-2 [&_blockquote]:border-slate-200 [&_blockquote]:pl-4 [&_blockquote]:italic [&_h2]:mt-8 [&_h2]:text-xl [&_h2]:font-bold [&_h2]:text-slate-900 [&_h3]:mt-6 [&_h3]:text-lg [&_h3]:font-semibold [&_h3]:text-slate-900 [&_li]:my-1 [&_ol]:list-decimal [&_ol]:pl-6 [&_p]:my-4 [&_table]:my-4 [&_table]:w-full [&_td]:border [&_td]:border-slate-200 [&_td]:px-2 [&_td]:py-1 [&_th]:border [&_th]:border-slate-200 [&_th]:bg-slate-50 [&_th]:px-2 [&_th]:py-1 [&_ul]:list-disc [&_ul]:pl-6"
        dangerouslySetInnerHTML={{ __html: post.body }}
      />
    </article>
  );
}
