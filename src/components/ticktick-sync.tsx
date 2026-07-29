"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export function TickTickSync({
  configured,
  connected,
}: {
  configured: boolean;
  connected: boolean;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [warning, setWarning] = useState<string | null>(null);

  if (!configured) {
    return (
      <p className="text-sm text-[var(--muted)]">
        TickTick isn&rsquo;t configured yet. Add the client ID and secret to
        your environment to sync groceries automatically.
      </p>
    );
  }

  if (!connected) {
    return (
      <a href="/api/ticktick/auth" className="btn btn-secondary w-full">
        Connect TickTick
      </a>
    );
  }

  async function sync() {
    setBusy(true);
    setMessage(null);
    setWarning(null);
    try {
      const response = await fetch("/api/ticktick/sync", { method: "POST" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Sync failed");

      setMessage(`Imported ${data.imported} items, ${data.bought} bought.`);
      if (!data.sawCompletedTasks) {
        setWarning(
          "Nothing came back marked as bought. If you have checked items off in TickTick, the API may not be returning completed tasks — tick the ones you bought below.",
        );
      }
      router.refresh();
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Sync failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <button
        type="button"
        className="btn btn-secondary w-full"
        onClick={sync}
        disabled={busy}
      >
        {busy ? "Syncing…" : "Sync from TickTick"}
      </button>
      {message ? (
        <p className="mt-2 text-sm text-[var(--muted)]">{message}</p>
      ) : null}
      {warning ? (
        <p className="mt-2 text-sm" style={{ color: "var(--accent)" }}>
          {warning}
        </p>
      ) : null}
    </div>
  );
}
