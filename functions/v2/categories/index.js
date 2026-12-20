import { json } from "../../_lib/upstream.js";
import { listCategories } from "../../_lib/v2/categories.js";

export function onRequestGet() {
  const categories = listCategories();
  return json(
    {
      ok: true,
      count: categories.length,
      categories,
    },
    { ttl: 86400 },
  );
}
