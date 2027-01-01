import { absolute, shareImage } from '@/lib/site-config';

interface Props {
  appName: string;
  appDescription: string;
  appUrl: string;
  breadcrumbs?: { name: string; url: string }[];
  faqItems?: { question: string; answer: string }[];
  article?: { headline: string; datePublished?: string; dateModified?: string };
  steps?: { name: string; text: string }[];
  application?: boolean;
  productivity?: boolean;
  items?: { name: string; url: string }[];
}

export function StructuredData(props: Props) {
  const {
    appName,
    appDescription,
    appUrl,
    breadcrumbs,
    faqItems,
    article,
    application,
    productivity,
    items,
  } = props;
  const url = absolute(appUrl);
  const site = { '@id': absolute('/#website') };
  const publisher = { '@id': absolute('/#organization') };
  const page = { '@id': url + '#page' };
  const graph: Record<string, unknown>[] = [
    {
      ...publisher,
      '@type': 'Organization',
      name: 'Downly',
      url: absolute('/'),
      logo: absolute('/favicon.svg'),
    },
    {
      ...site,
      '@type': 'WebSite',
      name: 'Downly',
      url: absolute('/'),
      inLanguage: 'en',
      publisher,
    },
    {
      ...page,
      '@type': items
        ? 'CollectionPage'
        : appUrl === '/about'
          ? 'AboutPage'
          : appUrl === '/contact'
            ? 'ContactPage'
            : 'WebPage',
      url,
      name: appName,
      description: appDescription,
      inLanguage: 'en',
      isPartOf: site,
      publisher,
      breadcrumb: breadcrumbs && { '@id': url + '#breadcrumbs' },
      mainEntity:
        items || article || application ? { '@id': url + '#main' } : undefined,
      hasPart: faqItems?.length ? { '@id': url + '#faq' } : undefined,
    },
  ];
  if (items)
    graph.push({
      '@type': 'ItemList',
      '@id': url + '#main',
      name: appName,
      numberOfItems: items.length,
      itemListElement: items.map((item, index) => ({
        '@type': 'ListItem',
        position: index + 1,
        name: item.name,
        url: absolute(item.url),
      })),
    });
  if (props.steps?.length)
    graph.push({
      '@type': 'HowTo',
      '@id': url + '#instructions',
      name: 'How to use ' + appName,
      isPartOf: page,
      step: props.steps.map(({ name, text }, index) => ({
        '@type': 'HowToStep',
        name,
        text,
        position: index + 1,
      })),
    });
  if (application)
    graph.push({
      '@type': 'WebApplication',
      '@id': url + '#main',
      name: appName,
      description: appDescription,
      url,
      applicationCategory: productivity
        ? 'ProductivityApplication'
        : 'MultimediaApplication',
      operatingSystem: 'Any',
      publisher,
      mainEntityOfPage: page,
      browserRequirements: 'JavaScript enabled',
      isAccessibleForFree: true,
      offers: { '@type': 'Offer', price: 0, priceCurrency: 'GBP' },
    });
  if (breadcrumbs)
    graph.push({
      '@type': 'BreadcrumbList',
      '@id': url + '#breadcrumbs',
      itemListElement: [{ name: 'Home', url: '/' }, ...breadcrumbs].map(
        (item, i) => ({
          '@type': 'ListItem',
          position: i + 1,
          name: item.name,
          item: absolute(item.url),
        }),
      ),
    });
  if (article)
    graph.push({
      '@type': 'Article',
      '@id': url + '#main',
      ...article,
      author: publisher,
      description: appDescription,
      mainEntityOfPage: page,
      publisher,
      image: shareImage,
      inLanguage: 'en',
    });
  if (faqItems?.length)
    graph.push({
      '@type': 'FAQPage',
      '@id': url + '#faq',
      isPartOf: page,
      mainEntity: faqItems.map(({ question, answer }) => ({
        '@type': 'Question',
        name: question,
        acceptedAnswer: { '@type': 'Answer', text: answer },
      })),
    });
  const json = JSON.stringify({
    '@context': 'https://schema.org',
    '@graph': graph,
  }).replace(/</g, '\\u003c');
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: json }}
    />
  );
}
