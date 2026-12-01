import Link from "next/link";

export default function LegalPage({
  title,
  content,
  emptyText = "This page is being updated.",
}: {
  title: string;
  content?: string;
  emptyText?: string;
}) {
  return (
    <>
      <section className="bg-gradient-to-r from-[#1a3a5c] to-[#2a7a8c] py-20 text-white text-center">
        <div className="container-main">
          <span className="section-label !text-[#d4bc6a]">Policies</span>
          <h1 className="font-serif text-4xl sm:text-5xl font-bold mt-2">{title}</h1>
        </div>
      </section>
      <section className="py-16 bg-white">
        <div className="container-main max-w-3xl">
          {content ? (
            <div className="text-gray-700 leading-relaxed whitespace-pre-line text-base space-y-4">
              {content}
            </div>
          ) : (
            <p className="text-center text-gray-500 py-10">{emptyText}</p>
          )}
          <div className="mt-10 pt-6 border-t border-gray-100">
            <Link href="/contact" className="text-sm font-semibold text-[#1a3a5c] hover:text-[#b8860b] hover:underline">
              Questions? Contact us →
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
