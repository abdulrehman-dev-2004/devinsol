import Link from "next/link";
import type { Metadata } from "next";
import { listPublishedPosts } from "@/lib/blog";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Blog | Devinsol",
  description: "All published articles on Devinsol.",
};

export default async function BlogListPage() {
  const posts = await listPublishedPosts(50);

  return (
    <>
      <div className="article-header">
        <h1>Blog</h1>
        <p style={{ color: "var(--muted)" }}>All published articles and updates.</p>
      </div>

      {posts.length === 0 ? (
        <div className="empty-state">
          No published posts yet.
        </div>
      ) : (
        <div className="post-list">
          {posts.map((post) => (
            <article key={post.id} className="post-card">
              <Link href={`/blog/${post.slug}`}>
                <h2>{post.title}</h2>
              </Link>
              <div className="post-meta">
                {post.author && <span>By {post.author}</span>}
                <span>
                  {new Date(post.published_at ?? post.created_at).toLocaleDateString("en-US", {
                    year: "numeric",
                    month: "short",
                    day: "numeric",
                  })}
                </span>
                {Array.isArray(post.categories) && post.categories.length > 0 && (
                  <span>{post.categories.join(", ")}</span>
                )}
              </div>
              {post.excerpt && <p className="post-excerpt">{post.excerpt}</p>}
            </article>
          ))}
        </div>
      )}
    </>
  );
}
