'use client';
import { usePathname } from 'next/navigation';
import { bySlug } from '@/pdf/catalog';
export function AdScript() {
  const path = usePathname();
  return bySlug(path.slice(1)) ? null : (
    <script
      async
      src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-9656841908386656"
      crossOrigin="anonymous"
    />
  );
}
