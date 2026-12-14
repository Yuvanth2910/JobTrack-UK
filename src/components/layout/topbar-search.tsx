"use client";

import {
  useState,
  useTransition,
  type FormEvent,
} from "react";

import { useRouter } from "next/navigation";

import {
  Search,
  X,
  LoaderCircle,
} from "lucide-react";

import { buildApplicationsUrl } from "@/lib/applications/url";

export function TopbarSearch() {
  const router = useRouter();

  const [search, setSearch] = useState("");
  const [isPending, startTransition] = useTransition();

  function handleSubmit(
    event: FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault();

    if (isPending) return;

    const query = search.trim().slice(0, 100);

    setSearch(query);

    const url = buildApplicationsUrl({
      search: query,
      status: "all",
      type: "all",
      sort: "newest",
      page: 1,
    });

    startTransition(() => {
      router.push(url);
    });
  }

  return (
    <form
      role="search"
      aria-label="Global application search"
      aria-busy={isPending}
      onSubmit={handleSubmit}
      className="flex min-w-0 w-full max-w-md items-center gap-2 rounded-xl border border-border bg-surface-secondary px-2 py-2 sm:gap-3 sm:px-4 focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/10"
    >
      <button
        type="submit"
        aria-label="Submit application search"
        disabled={isPending}
        className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-muted transition-colors hover:text-primary disabled:opacity-60"
      >
        {isPending ? (
          <LoaderCircle
            size={18}
            className="animate-spin"
            aria-hidden="true"
          />
        ) : (
          <Search size={18} aria-hidden="true" />
        )}
      </button>

      <input
        type="search"
        name="search"
        value={search}
        maxLength={100}
        disabled={isPending}
        onChange={(event) =>
          setSearch(event.target.value)
        }
        placeholder="Search applications..."
        aria-label="Global search applications"
        autoComplete="off"
        className="min-w-0 w-full bg-transparent text-sm text-foreground outline-none placeholder:text-muted [&::-webkit-search-cancel-button]:appearance-none"
      />

      {search && (
        <button
          type="button"
          aria-label="Clear application search"
          disabled={isPending}
          onClick={() => setSearch("")}
          className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-muted hover:bg-surface hover:text-foreground"
        >
          <X size={15} aria-hidden="true" />
        </button>
      )}

      <span role="status" className="sr-only">
        {isPending ? "Searching applications..." : ""}
      </span>
    </form>
  );
}
