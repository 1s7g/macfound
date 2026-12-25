import Link from "next/link";
import { redirect } from "next/navigation";

import { ButtonLink } from "@/components/ui";
import { getUser } from "@/lib/session";

export default async function Home({
  searchParams,
}: {
  searchParams: Promise<{ deleted?: string }>;
}) {
  if (await getUser()) redirect("/lost");
  const { deleted } = await searchParams;

  return (
    <main id="main" className="mx-auto flex min-h-dvh w-full max-w-lg flex-col justify-center px-6 py-16">
      {deleted && (
        <p
          role="status"
          className="mb-8 rounded-control border border-line bg-sunken px-4 py-3 text-sm text-ink"
        >
          Your account and everything in it has been deleted.
        </p>
      )}
      <h1 className="mt-auto text-5xl font-bold tracking-tight text-ink sm:text-6xl">
        MacFound
      </h1>
      <p className="mt-3 text-lg text-muted">
        Lost &amp; found for McMaster students.
      </p>

      <ButtonLink href="/signin" size="lg" className="mt-10 w-full sm:w-auto sm:self-start">
        Sign in with McMaster email
      </ButtonLink>

      <p className="mt-auto pt-12 text-xs text-subtle">
        A student project, not affiliated with McMaster University.{" "}
        <Link href="/privacy" className="underline underline-offset-2">
          Privacy
        </Link>
      </p>
    </main>
  );
}
