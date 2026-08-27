import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight } from "lucide-react";

/**
 * The blog, fed by the API. Posts are written in the admin panel
 * (/admin/blog); this page only ever sees published ones. Server-rendered so
 * a post is in the first HTML response — the entire point of a blog is being
 * indexed.
 */

export const metadata: Metadata = {
  title: "Bloq – Jabish",
  description:
    "Müəllimlər üçün bələdçilər və praktik məsləhətlər: imtahan hazırlamaq, sual yazmaq, avtomatik qiymətləndirilən testlər.",
  alternates: { canonical: "/blog" },
};

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000/api";

// Explicit month names: ICU's az-AZ data renders long months as "M08" in both
// Node and Chrome (the DatePicker hit the same gap), so Intl is not an option.
const AZ_MONTHS = [
  "yanvar", "fevral", "mart", "aprel", "may", "iyun",
  "iyul", "avqust", "sentyabr", "oktyabr", "noyabr", "dekabr",
];

function formatDate(iso: string): string {
  const d = new Date(iso);

  return `${d.getDate()} ${AZ_MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}

type PostCard = {
  slug: string;
  title: string;
  excerpt: string | null;
  published_at: string;
};

async function fetchPosts(): Promise<PostCard[]> {
  try {
    const res = await fetch(`${API_URL}/public/posts`, { next: { revalidate: 300 } });
    if (!res.ok) return [];
    const data = (await res.json()) as { posts: PostCard[] };

    return data.posts;
  } catch {
    // The blog must not take the site down with it: an unreachable API
    // renders the empty state, not an error page.
    return [];
  }
}

export default async function BlogIndexPage() {
  const posts = await fetchPosts();

  return (
    <div className="mx-auto max-w-3xl px-4 py-12 sm:py-16">
      <header>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
          Jabish Bloq
        </h1>
        <p className="mt-3 text-lg text-slate-600">
          Müəllimlər üçün bələdçilər və praktik məsləhətlər.
        </p>
      </header>

      {posts.length === 0 ? (
        <p className="mt-10 text-sm text-slate-500">Hələ yazı yoxdur — tezliklə.</p>
      ) : (
        <div className="mt-10 grid gap-6 sm:grid-cols-2">
          {posts.map((post) => (
            <Link
              key={post.slug}
              href={`/blog/${post.slug}`}
              className="group flex flex-col rounded-xl border border-slate-200 bg-white p-6 transition-all hover:-translate-y-0.5 hover:border-brand-300 hover:shadow-md"
            >
              <span className="text-xs text-slate-400">{formatDate(post.published_at)}</span>
              <span className="mt-2 font-semibold text-slate-900 group-hover:text-brand-700">
                {post.title}
              </span>
              {post.excerpt && (
                <span className="mt-2 flex-1 text-sm leading-relaxed text-slate-600">
                  {post.excerpt}
                </span>
              )}
              <span className="mt-4 inline-flex items-center gap-1 text-sm font-medium text-brand-600">
                Oxu
                <ChevronRight size={14} className="transition-transform group-hover:translate-x-0.5" />
              </span>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
