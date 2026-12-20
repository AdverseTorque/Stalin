"use client";

import useSWR, { useSWRConfig } from "swr";

interface OsintMe {
  /** False until the site owner configures OSINT_SECRET. */
  open: boolean;
  viewer: { name: string; email: string } | null;
}

const fetcher = (url: string): Promise<OsintMe> => fetch(url).then((r) => r.json());

export function useOsint() {
  const { data, mutate } = useSWR<OsintMe>("/api/osint/me", fetcher, { revalidateOnFocus: false });
  const { mutate: mutateKey } = useSWRConfig();
  /** After unlocking / signing out: refetch who I am and the (now different) event list. */
  const refresh = async () => {
    await mutate();
    await mutateKey("/api/events");
  };
  return { open: data?.open ?? false, viewer: data?.viewer ?? null, checked: data !== undefined, refresh };
}
