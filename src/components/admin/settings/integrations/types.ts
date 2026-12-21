export type AdminField = { secret: boolean; value?: string; set: boolean; preview?: string; source?: "db" | "env"; broken?: boolean };
export type Provider = { fields: Record<string, AdminField>; updatedAt?: string; updatedBy?: string };
export type IntegrationsRes = {
  line: Provider & { status: { notify: boolean; chat: boolean } };
  meta: Provider & { status: { messenger: boolean; instagram: boolean } };
  r2: boolean;
  canEncrypt: boolean;
};
export type ProviderId = "line" | "meta";
