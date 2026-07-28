// Hotlinked from KenGen's own public site for now. For production, download
// this and serve it from /public instead so the mark doesn't depend on
// kengen.co.ke staying up / keeping this exact path.
const LOGO_URL =
  "https://www.kengen.co.ke/wp-content/uploads/2025/03/KenGen_Logo_2020_without_slogan-removebg-preview.png";

// The KenGen logo image sits beside a text wordmark -- "KenGen" over
// "Konnect" -- inside a rounded rectangle in KenGen's corporate purple/
// orange. "size" scales the whole mark proportionally so existing call
// sites (Nav passes 34, the auth pages pass 40) keep their relative
// sizing without needing any changes on their end.
export default function BrandMark({
  size = 34,
  large = false,
}: {
  size?: number;
  large?: boolean;
}) {
  const scale = size / 34;
  const titleSize = (large ? 22 : 17) * scale;
  const subtitleSize = (large ? 12 : 10) * scale;

  return (
    <div className="inline-flex items-center gap-2">
      <img
        src={LOGO_URL}
        alt="KenGen logo"
        style={{ width: size, height: size }}
        className="object-contain block shrink-0"
      />
      <div
        className="inline-flex flex-col items-start rounded-xl shadow-sm bg-gradient-to-br from-[#3B2E8C] to-[#F2941D]"
        style={{ padding: `${6 * scale}px ${14 * scale}px` }}
      >
        <span
          className="font-bold tracking-tight leading-none text-white"
          style={{ fontSize: titleSize }}
        >
          KenGen
        </span>
        <span
          className="text-white/85 font-semibold tracking-widest uppercase leading-tight"
          style={{ fontSize: subtitleSize }}
        >
          Konnect
        </span>
      </div>
    </div>
  );
}
