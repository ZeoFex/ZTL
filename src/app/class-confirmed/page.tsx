import Link from "next/link";

export const metadata = { title: "Class confirmed · ZTL" };

export default async function ClassConfirmedPage({
  searchParams,
}: {
  searchParams: Promise<{ title?: string; room?: string; error?: string }>;
}) {
  const { title, room, error } = await searchParams;
  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 p-6">
      <div className="w-full max-w-md rounded-2xl bg-white p-8 text-center shadow-sm">
        {error ? (
          <>
            <h1 className="text-xl font-bold text-slate-900">We could not confirm this</h1>
            <p className="mt-2 text-sm text-slate-600">{error}</p>
          </>
        ) : (
          <>
            <h1 className="text-xl font-bold text-slate-900">Thank you, you are confirmed</h1>
            <p className="mt-2 text-sm text-slate-600">
              We&apos;ll see you at {title ? <strong>{title}</strong> : "your class"}.
            </p>
            {room ? (
              <Link
                href={`/classroom/${encodeURIComponent(room)}`}
                className="mt-6 inline-block rounded-xl bg-[#0071E3] px-5 py-2.5 text-sm font-semibold text-white"
              >
                Go to the classroom
              </Link>
            ) : null}
          </>
        )}
      </div>
    </main>
  );
}
