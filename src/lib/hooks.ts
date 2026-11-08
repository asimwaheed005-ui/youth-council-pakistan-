"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { supabase } from "./supabase";
import { errorMessage } from "./utils";
import type { ContactSettings, HomepageSettings, SeoSettings } from "./types";

export interface AsyncState<T> {
  data: T | undefined;
  error: string | null;
  loading: boolean;
  reload: () => Promise<void>;
  setData: (next: T | ((prev: T | undefined) => T)) => void;
}

/**
 * Run an async loader on mount and whenever `deps` change.
 * The loader should throw (or return a Supabase `{error}`) on failure.
 */
export function useAsync<T>(loader: () => Promise<T>, deps: unknown[] = []): AsyncState<T> {
  const [data, setDataState] = useState<T | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const loaderRef = useRef(loader);
  loaderRef.current = loader;
  const run = useRef(0);

  const reload = useCallback(async () => {
    const id = ++run.current;
    setLoading(true);
    setError(null);
    try {
      const result = await loaderRef.current();
      if (id === run.current) setDataState(result);
    } catch (e) {
      if (id === run.current) setError(errorMessage(e));
    } finally {
      if (id === run.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    reload();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  const setData = useCallback((next: T | ((prev: T | undefined) => T)) => {
    setDataState((prev) => (typeof next === "function" ? (next as (p: T | undefined) => T)(prev) : next));
  }, []);

  return { data, error, loading, reload, setData };
}

/** Unwrap a Supabase response, throwing its error. */
export async function must<T>(promise: PromiseLike<{ data: T | null; error: unknown }>): Promise<T> {
  const { data, error } = await promise;
  if (error) throw error;
  return data as T;
}

type SettingsMap = { homepage: HomepageSettings; contact: ContactSettings; seo: SeoSettings };

const settingsCache = new Map<string, Promise<unknown>>();

/** Read a public site_settings value (cached for the page session). */
export function useSiteSetting<K extends keyof SettingsMap>(key: K) {
  return useAsync<SettingsMap[K] | null>(async () => {
    if (!settingsCache.has(key)) {
      settingsCache.set(
        key,
        (async () => {
          const { data, error } = await supabase.from("site_settings").select("value").eq("key", key).maybeSingle();
          if (error) {
            settingsCache.delete(key);
            throw error;
          }
          return (data?.value as SettingsMap[K]) ?? null;
        })(),
      );
    }
    return settingsCache.get(key) as Promise<SettingsMap[K] | null>;
  }, [key]);
}

export function clearSettingsCache() {
  settingsCache.clear();
}

/** Set document.title on client-rendered detail pages. */
export function useDocumentTitle(title: string | undefined | null) {
  useEffect(() => {
    if (title) document.title = `${title} | Youth Council Pakistan`;
  }, [title]);
}
