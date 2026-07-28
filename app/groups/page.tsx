import { redirect } from "next/navigation";

// The Groups list now lives as a tab on the Directory page (Directory +
// Groups were consolidated into one nav entry) -- this route is kept so
// old links/bookmarks to /groups still land somewhere sensible. Group
// detail pages (/groups/[id]) and creation (/groups/new) are unaffected.
export default function GroupsRedirect() {
  redirect("/directory?tab=groups");
}
