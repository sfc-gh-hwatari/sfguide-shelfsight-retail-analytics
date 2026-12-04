import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";
import { AppProvider } from "@/components/app-context";
import { PageFrame, Sidebar } from "@/components/sidebar";

export const metadata: Metadata = {
  title: "ShelfSight | ID-POS 分析（サンプル）",
  description: "はれのひマート（架空）の合成 ID-POS データで、ABC・顧客属性・トレンド・バスケット・ブランド分析と AI への質問を試せるサンプルです。",
};

const themeScript = `try{var t=localStorage.getItem("shelfsight-theme");if(t==="dark"||(!t&&matchMedia("(prefers-color-scheme: dark)").matches))document.documentElement.classList.add("dark")}catch(e){}`;

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="ja" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body>
        <AppProvider>
          <Sidebar />
          <PageFrame>{children}</PageFrame>
        </AppProvider>
      </body>
    </html>
  );
}
