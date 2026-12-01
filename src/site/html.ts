// ABOUTME: Escapes text for safe inclusion in HTML content and attribute values.
// ABOUTME: Every value that did not originate in this codebase passes through here before reaching a Page.

const ENTITIES: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };

export function escapeHtml(text: string): string {
  return text.replace(/[&<>"']/g, (character) => ENTITIES[character] ?? character);
}
