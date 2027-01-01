import { posts } from '@/lib/resources';
import { Resource } from '@/components/Resource';
import { pageMeta } from '@/lib/site-config';
export const dynamicParams = false;
export function generateStaticParams() {
  return Object.keys(posts).map((slug) => ({ slug }));
}
type Props = { params: Promise<{ slug: string }> };
export async function generateMetadata({ params }: Props) {
  const { slug } = await params;
  const post = posts[slug];
  return pageMeta('/blog/' + slug, post.title, post.intro, true);
}
export default async function Page({ params }: Props) {
  return <Resource slug={(await params).slug} />;
}
