"use client";

import { useAffiliateMe } from "../use-affiliate";
import { Notices } from "../notices";
import { PayoutForm } from "../payout-form";
import { ConnectedAccounts } from "../connected-accounts";
import styles from "../portal.module.css";

export function SettingsPage() {
  const me = useAffiliateMe();
  const d = me.data;
  return (
    <>
      <Notices me={me} />
      {d && (
        <div className={styles.cols}>
          <div className={styles.colMain}><PayoutForm initial={d.affiliate.payout} onSaved={() => me.mutate()} /></div>
          <div className={styles.colSide}><ConnectedAccounts providers={d.affiliate.providers} hasPassword={d.affiliate.hasPassword} /></div>
        </div>
      )}
    </>
  );
}

