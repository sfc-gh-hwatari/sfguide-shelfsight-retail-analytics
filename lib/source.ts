"use client";

// The app's data interface. Screens use only this. Sample mode answers every
// call in the browser from the bundled synthetic data (lib/sample-engine.ts).
// A Live implementation backed by Snowflake can be added behind the same shape.
import { useEffect, useState } from "react";
import type { Engine } from "./sample-engine";
import { loadEngine } from "./sample-engine";

export type Mode = "sample" | "live";

export function useEngine(): { engine?: Engine; error?: string } {
  const [state, setState] = useState<{ engine?: Engine; error?: string }>({});
  useEffect(() => {
    let alive = true;
    loadEngine().then((engine) => alive && setState({ engine })).catch((e) => alive && setState({ error: e instanceof Error ? e.message : String(e) }));
    return () => { alive = false; };
  }, []);
  return state;
}

/** Runs a (synchronous) engine query after paint so the loading state can render first. */
export function useQuery<T>(engine: Engine | undefined, fn: (e: Engine) => T, deps: unknown[]): { data?: T; loading: boolean; error?: string } {
  const [state, setState] = useState<{ data?: T; loading: boolean; error?: string }>({ loading: true });
  useEffect(() => {
    if (!engine) return;
    let alive = true;
    setState((s) => ({ data: s.data, loading: true }));
    const id = window.setTimeout(() => {
      try { const data = fn(engine); if (alive) setState({ data, loading: false }); }
      catch (e) { if (alive) setState({ loading: false, error: e instanceof Error ? e.message : String(e) }); }
    }, 16);
    return () => { alive = false; window.clearTimeout(id); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [engine, ...deps]);
  return state;
}
