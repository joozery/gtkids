"use client";

import { useAffiliateMe } from "../use-affiliate";
import { Notices } from "../notices";
import { LinkBuilder } from "../link-builder";

export function LinksPage() {
  const me = useAffiliateMe();
  return (
    <>
      <Notices me={me} />
      {me.data && <LinkBuilder code={me.data.affiliate.code} />}
    </>
  );
}

