"use client";

import type { ReactNode } from "react";
import { TopBar } from "./top-bar";
import { ErrorBox, Loading } from "./ui";
import { useApp } from "./app-context";

/** Standard page chrome: top bar, padded content, and a loading state until the sample data is ready. */
export function Page({ title, subtitle, children, needsEngine = true }: { title?: string; subtitle?: string; children: ReactNode; needsEngine?: boolean }) {
  const { engine, engineError } = useApp();
  return (
    <>
      <TopBar title={title} subtitle={subtitle} />
      <main className="mx-auto max-w-[1440px] px-4 pb-16 pt-6 lg:px-8">
        {engineError ? <ErrorBox message={engineError} /> : needsEngine && !engine ? <Loading /> : children}
      </main>
    </>
  );
}
