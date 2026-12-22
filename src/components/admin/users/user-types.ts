import type { AdminUser } from "../use-admin";

export type UserRow = AdminUser & {
  createdAt: string;
  lastLoginAt: string | null;
  activeSessions: number;
};
