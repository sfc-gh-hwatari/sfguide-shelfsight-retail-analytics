"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import type { Engine } from "@/lib/sample-engine";
import { useEngine } from "@/lib/source";
import type { Conditions } from "@/lib/types";
import { DEFAULT_CONDITIONS, loadConditions, storeConditions } from "@/lib/conditions";

interface Ctx {
  engine?: Engine;
  engineError?: string;
  conditions: Conditions;
  setConditions: (c: Conditions) => void;
  reset: () => void;
  ready: boolean;
}

const AppCtx = createContext<Ctx | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const { engine, error } = useEngine();
  const [conditions, setState] = useState<Conditions>(DEFAULT_CONDITIONS);
  const [ready, setReady] = useState(false);
  useEffect(() => { setState(loadConditions()); setReady(true); }, []);
  const setConditions = useCallback((c: Conditions) => { setState(c); storeConditions(c); }, []);
  const reset = useCallback(() => setConditions(DEFAULT_CONDITIONS), [setConditions]);
  const value = useMemo(() => ({ engine, engineError: error, conditions, setConditions, reset, ready }), [engine, error, conditions, setConditions, reset, ready]);
  return <AppCtx.Provider value={value}>{children}</AppCtx.Provider>;
}

export function useApp(): Ctx {
  const ctx = useContext(AppCtx);
  if (!ctx) throw new Error("useApp must be used inside AppProvider");
  return ctx;
}
