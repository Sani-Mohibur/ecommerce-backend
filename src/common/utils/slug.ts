/**
 * Generate a URL-safe slug from a string.
 * Normalizes to lowercase, replaces spaces/special chars with hyphens.
 */
export function generateSlug(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, '')
    .replace(/[\s_]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/**
 * Normalize a permission name: lowercase, trim, replace spaces with colons.
 */
export function normalizePermissionName(name: string): string {
  return name.toLowerCase().trim().replace(/\s+/g, ':');
}
