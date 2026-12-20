import { fail, json } from "../../_lib/upstream.js";
import { findCategory } from "../../_lib/v2/categories.js";

export function onRequestGet(context) {
  const slug = context.params?.category;
  const match = findCategory(slug);
  if (!match) {
    return fail(`Unknown category "${slug}". List all categories at /v2/categories.`, 404);
  }
  return json(
    {
      ok: true,
      category: match.category,
      subcategory: match.subcategory,
    },
    { ttl: 86400 },
  );
}
