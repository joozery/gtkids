import "server-only";
import { revalidateTag } from "next/cache";
import { CATALOG_TAG, SETTINGS_TAG } from "./queries/catalog";
import { invalidateSettingsCache } from "./services/settings";

// expire: 0 = หน้าร้านเห็นข้อมูลใหม่ทันทีในคำขอถัดไป
export function revalidateCatalog() {
  revalidateTag(CATALOG_TAG, { expire: 0 });
}

export function revalidateSettings() {
  invalidateSettingsCache();
  revalidateTag(SETTINGS_TAG, { expire: 0 });
}
