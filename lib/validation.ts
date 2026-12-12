/**
 * Small, dependency-free validation helpers shared by admin Server Actions.
 * Every mutation validates its input server-side; the client never decides
 * whether an operation is allowed.
 */

export type FieldErrors = Record<string, string>;

export type Result<T = undefined> =
	| { ok: true; data: T }
	| { ok: false; errors: FieldErrors };

export function fail(errors: FieldErrors): { ok: false; errors: FieldErrors } {
	return { ok: false, errors };
}

export function fieldError(field: string, message: string) {
	return fail({ [field]: message });
}

export function readText(form: FormData, key: string): string {
	const value = form.get(key);
	return typeof value === "string" ? value.trim() : "";
}

export function readOptionalText(form: FormData, key: string): string | null {
	const value = readText(form, key);
	return value.length > 0 ? value : null;
}

export function requireText(
	form: FormData,
	key: string,
	label: string,
	max = 200,
): { value: string } | { error: FieldErrors } {
	const value = readText(form, key);
	if (!value) return { error: { [key]: `${label} is required.` } };
	if (value.length > max) return { error: { [key]: `${label} is too long (max ${max}).` } };
	return { value };
}

/** Only http(s) URLs are accepted, so stored links cannot become javascript: URLs. */
export function requireHttpUrl(
	form: FormData,
	key: string,
	label: string,
): { value: string } | { error: FieldErrors } {
	const value = readText(form, key);
	if (!value) return { error: { [key]: `${label} is required.` } };

	let parsed: URL;
	try {
		parsed = new URL(value);
	} catch {
		return { error: { [key]: "Enter a valid URL, including https://" } };
	}
	if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
		return { error: { [key]: "Only http and https links are allowed." } };
	}
	return { value: parsed.toString() };
}

/** Derives a URL-safe slug from a course code, e.g. "NCE 301" -> "nce-301". */
export function slugify(input: string): string {
	return input
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, "-")
		.replace(/^-+|-+$/g, "")
		.slice(0, 60);
}

export function isUuid(value: string): boolean {
	return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
}

export function readIdList(form: FormData, key: string): string[] {
	const raw = form.get(key);
	if (typeof raw !== "string" || raw.length === 0) return [];
	try {
		const parsed: unknown = JSON.parse(raw);
		if (!Array.isArray(parsed)) return [];
		return parsed.filter((item): item is string => typeof item === "string" && isUuid(item));
	} catch {
		return [];
	}
}
