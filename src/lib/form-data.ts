import { z } from "zod";

/**
 * Server Actions that take a file receive a FormData with two parts: `payload`
 * (JSON, validated here with the same schema the browser form uses) and an
 * optional `file`. The result is the parsed payload plus the file, or a
 * validation failure that secureAction reports field by field.
 */
export function formDataSchema<S extends z.ZodType>(inner: S) {
  return z.instanceof(FormData).transform((fd, ctx) => {
    let json: unknown;
    try {
      json = JSON.parse(String(fd.get("payload") ?? ""));
    } catch {
      ctx.addIssue({ code: "custom", message: "The form could not be read. Reload the page and try again." });
      return z.NEVER;
    }
    const parsed = inner.safeParse(json);
    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        ctx.addIssue({ code: "custom", path: issue.path, message: issue.message });
      }
      return z.NEVER;
    }
    const entry = fd.get("file");
    const file = entry instanceof File && entry.size > 0 ? entry : null;
    return { data: parsed.data as z.output<S>, file };
  });
}

/** Builds the FormData the action above expects (browser side). */
export function buildFormData(payload: unknown, file?: File | null): FormData {
  const fd = new FormData();
  fd.set("payload", JSON.stringify(payload));
  if (file) fd.set("file", file);
  return fd;
}
