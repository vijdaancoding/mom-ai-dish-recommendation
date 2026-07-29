export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; error?: string }>;
}) {
  const params = await searchParams;

  return (
    <div className="flex min-h-[70dvh] flex-col justify-center">
      <h1 className="text-3xl font-bold">What&rsquo;s Cooking</h1>
      <p className="mt-2 text-[var(--muted)]">Enter the family passcode.</p>

      <form action="/api/login" method="post" className="mt-8 space-y-4">
        <input type="hidden" name="next" value={params.next ?? "/"} />
        <input
          className="field"
          type="password"
          name="passcode"
          autoComplete="current-password"
          placeholder="Passcode"
          aria-label="Passcode"
          autoFocus
          required
        />
        {params.error ? (
          <p className="text-sm font-medium text-[var(--danger)]">
            That passcode didn&rsquo;t match. Try again.
          </p>
        ) : null}
        <button type="submit" className="btn btn-primary w-full">
          Enter
        </button>
      </form>
    </div>
  );
}
