import { prisma } from "@/lib/prisma";
import BrandMark from "@/components/BrandMark";

// Deliberately not gated behind sign-in -- the whole point of a
// certificate's QR code is that anyone (an auditor, a client, another
// employer) can scan it and land on a page that confirms it's real
// without needing a KenGen Connect account.
export default async function CertifyPage({ params }: { params: { number: string } }) {
  const certificate = await prisma.courseCertificate.findUnique({
    where: { certificateNumber: params.number },
    include: { user: true, course: true },
  });

  const verifyUrl = `/certify/${params.number}`;
  const qrSrc = `https://api.qrserver.com/v1/create-qr-code/?size=180x180&data=${encodeURIComponent(
    verifyUrl
  )}`;

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 px-4 py-10">
      <div className="w-full max-w-md bg-white border border-gray-200 rounded-2xl p-8 text-center">
        <div className="flex justify-center mb-6">
          <BrandMark size={28} />
        </div>

        {!certificate ? (
          <>
            <div className="w-14 h-14 rounded-full bg-red-50 text-red-600 flex items-center justify-center text-2xl mx-auto mb-4">
              ✕
            </div>
            <h1 className="text-lg font-semibold mb-1">Certificate not found</h1>
            <p className="text-sm text-gray-500">
              No certificate matches number <span className="font-mono">{params.number}</span>. It may
              have been entered incorrectly.
            </p>
          </>
        ) : (
          <>
            <div className="w-14 h-14 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center text-2xl mx-auto mb-4">
              ✓
            </div>
            <h1 className="text-lg font-semibold mb-1">Valid certificate</h1>
            <p className="text-sm text-gray-500 mb-6">Issued by KenGen Connect Training</p>

            <div className="text-left bg-gray-50 rounded-xl p-4 mb-6 flex flex-col gap-2">
              <div>
                <p className="text-xs text-gray-400">Awarded to</p>
                <p className="text-sm font-semibold">{certificate.user.name}</p>
              </div>
              <div>
                <p className="text-xs text-gray-400">Course</p>
                <p className="text-sm font-semibold">{certificate.course.title}</p>
              </div>
              <div>
                <p className="text-xs text-gray-400">Issued on</p>
                <p className="text-sm">
                  {certificate.issuedAt.toLocaleDateString("en-GB", {
                    day: "numeric",
                    month: "long",
                    year: "numeric",
                  })}
                </p>
              </div>
              <div>
                <p className="text-xs text-gray-400">Certificate number</p>
                <p className="text-sm font-mono">{certificate.certificateNumber}</p>
              </div>
            </div>

            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={qrSrc}
              alt="QR code linking to this verification page"
              width={140}
              height={140}
              className="mx-auto rounded-lg border border-gray-100"
            />
            <p className="text-xs text-gray-400 mt-2">Scan to re-verify this certificate</p>
          </>
        )}
      </div>
    </div>
  );
}
