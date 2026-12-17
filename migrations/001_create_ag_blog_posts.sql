CREATE TABLE IF NOT EXISTS ag_blog_posts (
  id TEXT PRIMARY KEY,
  external_id TEXT UNIQUE NOT NULL,
  title TEXT NOT NULL,
  slug TEXT UNIQUE NOT NULL,
  content_html TEXT NOT NULL,
  excerpt TEXT,
  featured_image_url TEXT,
  featured_image_alt TEXT,
  categories JSONB NOT NULL DEFAULT '[]'::jsonb,
  subcategories JSONB NOT NULL DEFAULT '[]'::jsonb,
  tags JSONB NOT NULL DEFAULT '[]'::jsonb,
  author TEXT,
  seo_title TEXT,
  seo_description TEXT,
  seo_keywords JSONB NOT NULL DEFAULT '[]'::jsonb,
  status TEXT NOT NULL CHECK (status IN ('published', 'draft')),
  published_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_ag_blog_posts_sort
  ON ag_blog_posts (COALESCE(published_at, created_at) DESC, id DESC);
