// Shows a user's real profile photo if they've set one, falling back to
// their initials in a colored circle otherwise -- used everywhere a
// person's avatar shows up (feed, profile, directory, right rail,
// messages) so setting a photo in Edit Profile takes effect app-wide.
export default function Avatar({
  url,
  initials,
  size = 40,
  textSize,
  className = "",
}: {
  url?: string | null;
  initials?: string | null;
  size?: number;
  textSize?: string;
  className?: string;
}) {
  if (url) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={url}
        alt=""
        style={{ width: size, height: size }}
        className={`rounded-full object-cover shrink-0 ${className}`}
      />
    );
  }

  return (
    <div
      style={{ width: size, height: size }}
      className={`rounded-full bg-blue-50 flex items-center justify-center font-semibold text-accent shrink-0 ${
        textSize ?? "text-sm"
      } ${className}`}
    >
      {initials || "?"}
    </div>
  );
}
