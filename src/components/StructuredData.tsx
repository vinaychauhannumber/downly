import { absolute, shareImage } from '@/lib/site-config';

interface Props {
  appName: string;
  appDescription: string;
  appUrl: string;
  breadcrumbs?: {name: string; url: string}[];
  faqItems?: {question: string; answer: string}[];
  article?: {headline: string; datePublished: string};
  application?: boolean;
}

export function StructuredData({ appName, appDescription, appUrl, breadcrumbs, faqItems, article, application }: Props) {
  const url = absolute(appUrl);
  const graph: Record<string, unknown>[] = [];
  if (appUrl === '/') graph.push({ '@type': 'WebSite', name: 'Downly', url, inLanguage: 'en' });
  if (application) graph.push({
    '@type': 'WebApplication', name: appName, description: appDescription, url,
    applicationCategory: 'MultimediaApplication', operatingSystem: 'Any',
    browserRequirements: 'JavaScript enabled', isAccessibleForFree: true,
  });
  if (breadcrumbs) graph.push({
    '@type': 'BreadcrumbList',
    itemListElement: [{ name: 'Home', url: '/' }, ...breadcrumbs].map((item, i) => ({
      '@type': 'ListItem', position: i + 1, name: item.name, item: absolute(item.url),
    })),
  });
  if (article) graph.push({
    '@type': 'Article', ...article, description: appDescription, mainEntityOfPage: url,
    image: shareImage, inLanguage: 'en',
  });
  if (faqItems?.length) graph.push({
    '@type': 'FAQPage',
    mainEntity: faqItems.map(({ question, answer }) => ({
      '@type': 'Question', name: question, acceptedAnswer: { '@type': 'Answer', text: answer },
    })),
  });
  const json = JSON.stringify({ '@context': 'https://schema.org', '@graph': graph }).replace(/</g, '\\u003c');
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: json }} />;
}
