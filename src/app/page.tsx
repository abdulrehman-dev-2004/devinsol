import Link from "next/link";
import { listPublishedPosts } from "@/lib/blog";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const posts = await listPublishedPosts(5);

  return (
    <>
      <section className="hero">
        <h1>Devinsol Insights &amp; Engineering Blog</h1>
        <p>
          Practical articles, technical guides, and updates published directly to our platform.
        </p>
        <Link href="/blog" className="btn">
          Browse all posts
        </Link>
      </section>

      <section>
        <h2 style={{ marginBottom: "1.25rem", fontSize: "1.35rem" }}>Latest Articles</h2>
        {posts.length === 0 ? (
          <div className="empty-state">
            No published articles yet. Check back soon!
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
                </div>
                {post.excerpt && <p className="post-excerpt">{post.excerpt}</p>}
              </article>
            ))}
          </div>
        )}
      </section>
    </>
  );
}
