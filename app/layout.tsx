import "./globals.css";
import { Inter, Manrope, JetBrains_Mono } from "next/font/google";
import { Nav } from "../components/ui";

const body = Inter({ subsets: ["latin", "latin-ext"], variable: "--f-body" });
const head = Manrope({ subsets: ["latin"], variable: "--f-head" });
const num = JetBrains_Mono({ subsets: ["latin", "latin-ext"], variable: "--f-num" });
export const metadata = { title: "PaisaPath", description: "Know where your money goes." };

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-IN" className={`${body.variable} ${head.variable} ${num.variable}`}>
      <body>
        <div className="md:pl-48"><main className="mx-auto max-w-2xl space-y-6 p-5 pb-28"><p className="flex items-center gap-2 font-bold"><img src="/logo.svg" alt="" width={36} height={36} />PaisaPath</p>{children}</main></div>
        <Nav />
      </body>
    </html>
  );
}
