"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { getSectionTabs, type Section } from "../../lib/section-tabs";

export function SectionNavigation({ section, label }: { section: Section; label: string }) {
  const pathname = usePathname();
  const params = useSearchParams();
  return <nav className="report-navigation" aria-label={label}>
    {getSectionTabs(section, pathname, params.toString()).map(tab =>
      <Link key={tab.label} href={tab.href} aria-current={tab.active ? "page" : undefined}>{tab.label}</Link>)}
  </nav>;
}
