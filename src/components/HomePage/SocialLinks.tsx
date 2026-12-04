'use client';

import Image from "next/image";
import React from "react";
import { trackEvent } from "@/lib/analytics";

interface SocialLink {
  name: string;
  url: string;
  icon: string;
  bgColor: string;
}

interface SocialLinksProps {
  links: SocialLink[];
}

export const SocialLinks = React.memo(function SocialLinks({ links }: SocialLinksProps) {
  if (!links || links.length === 0) {
    return null;
  }

  return (
    <div className="flex flex-wrap gap-1">
      {links?.map((link, index) => (
        <React.Fragment key={link.name}>
          <a
            href={link.url}
            className="flex min-w-0 max-w-full items-center gap-1 px-2 py-1 rounded text-gray-600 hover:text-gray-900 [overflow-wrap:anywhere] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gray-500"
            style={{ backgroundColor: link.bgColor }}
            onClick={() => trackEvent('social_link_click', {
              category: 'click',
              properties: { platform: link.name, url: link.url }
            })}
          >
            <div className="relative w-4 h-4 shrink-0 rounded overflow-hidden flex items-center justify-center">
              <Image
                src={link.icon}
                alt=""
                width={16}
                height={16}
                className="object-contain"
              />
            </div>
            {link.name}
          </a>
          {index !== links.length - 1 && (
            <span aria-hidden="true" className="text-gray-300 flex items-center">|</span>
          )}
        </React.Fragment>
      ))}
    </div>
  );
});
