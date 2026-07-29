"use client";

import { useRef, useState, useTransition } from "react";

import { saveParsedGroceries } from "@/app/pantry/actions";

type Item = { name: string; bought: boolean };

export function GroceryImport() {
  const fileRef = useRef<HTMLInputElement>(null);
  const [parsed, setParsed] = useState<Item[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saving, startSaving] = useTransition();

  async function handleFile(file: File) {
    setBusy(true);
    setError(null);
    try {
      const base64 = await toBase64(file);
      const response = await fetch("/api/parse-groceries", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ image: base64, mimeType: file.type }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Could not read that image");

      if (!data.items?.length) {
        setError(
          "Couldn't find any grocery items in that image. Try a clearer screenshot, or type the list instead.",
        );
        setParsed(null);
      } else {
        setParsed(data.items);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setBusy(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  function commit() {
    if (!parsed) return;
    startSaving(async () => {
      await saveParsedGroceries(parsed.filter((i) => i.name.trim()));
      setParsed(null);
    });
  }

  if (parsed) {
    return (
      <div className="card p-4">
        <h3 className="font-semibold">Check this before saving</h3>
        <p className="mt-1 mb-4 text-sm text-[var(--muted)]">
          Tick what was actually bought. Fix any names that came out wrong.
        </p>

        <ul className="space-y-2">
          {parsed.map((item, index) => (
            <li key={index} className="flex items-center gap-3">
              <input
                type="checkbox"
                className="size-6 shrink-0 accent-[var(--primary)]"
                checked={item.bought}
                aria-label={`${item.name} bought`}
                onChange={(e) =>
                  setParsed((prev) =>
                    prev!.map((p, i) =>
                      i === index ? { ...p, bought: e.target.checked } : p,
                    ),
                  )
                }
              />
              <input
                className="field py-2"
                value={item.name}
                aria-label="Item name"
                onChange={(e) =>
                  setParsed((prev) =>
                    prev!.map((p, i) =>
                      i === index ? { ...p, name: e.target.value } : p,
                    ),
                  )
                }
              />
              <button
                type="button"
                aria-label={`Remove ${item.name}`}
                className="shrink-0 px-2 text-2xl leading-none text-[var(--muted)]"
                onClick={() =>
                  setParsed((prev) => prev!.filter((_, i) => i !== index))
                }
              >
                &times;
              </button>
            </li>
          ))}
        </ul>

        <div className="mt-5 flex gap-3">
          <button
            type="button"
            className="btn btn-primary flex-1"
            onClick={commit}
            disabled={saving}
          >
            {saving ? "Saving…" : "Save to pantry"}
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => setParsed(null)}
            disabled={saving}
          >
            Discard
          </button>
        </div>
      </div>
    );
  }

  return (
    <div>
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) void handleFile(file);
        }}
      />
      <button
        type="button"
        className="btn btn-secondary w-full"
        onClick={() => fileRef.current?.click()}
        disabled={busy}
      >
        {busy ? "Reading screenshot…" : "Import from screenshot"}
      </button>
      {error ? (
        <p className="mt-2 text-sm text-[var(--danger)]">{error}</p>
      ) : null}
    </div>
  );
}

function toBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result);
      // Strip the "data:image/png;base64," prefix — the API wants raw base64.
      resolve(result.slice(result.indexOf(",") + 1));
    };
    reader.onerror = () => reject(new Error("Could not read that file"));
    reader.readAsDataURL(file);
  });
}
