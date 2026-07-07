import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight } from "lucide-react";

export const metadata: Metadata = {
  title: "Blog – Portfelim",
  description:
    "Tips and guides for teachers using Portfelim to create exams, write better questions, and run auto-graded quizzes.",
};

type Post = {
  slug: string;
  title: string;
  excerpt: string;
  date: string;
  readingTime: string;
};

const POSTS: Post[] = [
  {
    slug: "getting-started-with-portfelim",
    title: "Getting started with Portfelim",
    excerpt:
      "Turn a stack of teaching material into a polished, editable exam in about five minutes – from upload to export.",
    date: "June 2026",
    readingTime: "4 min read",
  },
  {
    slug: "writing-better-multiple-choice-questions",
    title: "Writing better multiple-choice questions",
    excerpt:
      "Practical tips for clear stems and fair distractors, and how Portfelim helps you get a strong first draft fast.",
    date: "June 2026",
    readingTime: "5 min read",
  },
  {
    slug: "auto-graded-quizzes-for-your-class",
    title: "Auto-graded quizzes for your class",
    excerpt:
      "Share a quiz with a link, let students answer on any device, and review results without grading by hand.",
    date: "June 2026",
    readingTime: "4 min read",
  },
];

export default function BlogIndexPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-12 sm:py-16">
      <header>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
          Portfelim Blog
        </h1>
        <p className="mt-3 text-lg text-slate-600">
          Guides and practical tips to help you create better exams in less time.
        </p>
      </header>

      <div className="mt-10 grid gap-6 sm:grid-cols-2">
        {POSTS.map((post) => (
          <Link
            key={post.slug}
            href={`/blog/${post.slug}`}
            className="group flex flex-col rounded-xl border border-slate-200 bg-white p-6 transition hover:border-indigo-300 hover:shadow-sm"
          >
            <div className="flex items-center gap-2 text-xs text-slate-500">
              <span>{post.date}</span>
              <span aria-hidden="true">·</span>
              <span>{post.readingTime}</span>
            </div>
            <h2 className="mt-3 text-lg font-semibold text-slate-900 group-hover:text-indigo-600">
              {post.title}
            </h2>
            <p className="mt-2 flex-1 text-sm text-slate-600">{post.excerpt}</p>
            <span className="mt-4 inline-flex items-center gap-0.5 text-sm font-medium text-indigo-600">
              Read more <ChevronRight size={14} />
            </span>
          </Link>
        ))}
      </div>
    </div>
  );
}
