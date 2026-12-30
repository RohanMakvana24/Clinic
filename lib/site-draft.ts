export const draftKey = "aastha_website_preview_v1";
export type Draft = Record<string, string>;
export function parseDraft(raw: string | null): Draft {
  if (!raw) return {};
  const obj = JSON.parse(raw);
  if (
    !obj ||
    typeof obj !== "object" ||
    Array.isArray(obj) ||
    Object.entries(obj).some(
      ([key, value]) =>
        !/^(doctor|address|degree|announcement|service\.\w[\w-]*\.(title|description)|faq\.[\w-]+\.[qa]|review\.\d+\.(authorName|quote))$/.test(
          key,
        ) ||
        typeof value !== "string" ||
        value.length > 1000 ||
        !value.trim(),
    )
  )
    throw Error("Invalid website draft");
  return obj;
}
export function saveDraft(
  storage: Storage,
  prior: string | null,
  changes: Draft | null,
) {
  if (storage.getItem(draftKey) !== prior)
    throw Error("Draft changed in another tab. Reload to review it.");
  if (!changes) {
    storage.removeItem(draftKey);
    return null;
  }
  const raw = JSON.stringify(changes);
  parseDraft(raw);
  storage.setItem(draftKey, raw);
  return raw;
}
