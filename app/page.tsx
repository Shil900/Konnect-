import Link from "next/link";
import { config } from "@/lib/config";
import BrandMark from "@/components/BrandMark";

const features = [
  {
    title: "Company updates",
    body: "Announcements from every team, without digging through email.",
  },
  {
    title: "Groups that matter",
    body: "Join your team, guild, or interest group and see what they're working on.",
  },
  {
    title: "Recognize your team",
    body: "Give kudos, celebrate wins, and see what people across the company are shipping.",
  },
];

export default function LandingPage() {
  return (
    <div>
      <div className="flex justify-between items-center py-6 border-b border-gray-200 mb-8">
        <BrandMark />
        <div className="flex items-center gap-2">
          <Link
            href="/signin"
            className="border border-gray-300 rounded-md px-4 py-1.5 text-sm"
          >
            Sign in
          </Link>
          <Link
            href="/signup"
            className="bg-accent text-white rounded-md px-4 py-1.5 text-sm"
          >
            Sign up
          </Link>
        </div>
      </div>

      <div className="text-center px-8 pb-10">
        <h1 className="text-2xl font-medium mb-2">
          One place to stay connected with {config.companyName}
        </h1>
        <p className="text-sm text-gray-500 mb-5">
          Announcements, team updates, and the people you work with -- all in
          one feed.
        </p>
        <Link
          href="/signin"
          className="inline-block bg-accent text-white rounded-md px-5 py-2 text-sm font-medium"
        >
          Sign in with your work account
        </Link>
      </div>

      <div className="grid grid-cols-3 gap-3 pb-12">
        {features.map((f) => (
          <div key={f.title} className="bg-gray-50 rounded-md p-4">
            <p className="text-sm font-medium mb-1">{f.title}</p>
            <p className="text-xs text-gray-500">{f.body}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
