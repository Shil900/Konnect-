import { redirect } from "next/navigation";

// Celebrations was consolidated into the Events page (birthdays and work
// anniversaries now show alongside the events calendar there) -- this
// route stays around only so old links/bookmarks don't dead-end.
export default function CelebrationsPage() {
  redirect("/events");
}
