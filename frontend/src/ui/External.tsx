import type { ReactNode } from 'react';

/** Opens in a new tab: on Hugging Face the site runs in a frame, where GitHub and others refuse to load. */
export function External({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noopener">
      {children}
    </a>
  );
}
