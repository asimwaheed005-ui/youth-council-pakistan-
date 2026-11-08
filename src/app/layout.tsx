import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, Plus_Jakarta_Sans } from "next/font/google";
import { AuthProvider } from "@/lib/auth";
import { FeedbackProvider } from "@/components/ui/feedback";
import "./globals.css";

const display = Bricolage_Grotesque({ subsets: ["latin"], variable: "--font-bricolage", display: "swap", weight: ["500", "600", "700", "800"] });
const sans = Plus_Jakarta_Sans({ subsets: ["latin"], variable: "--font-jakarta", display: "swap" });

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || "https://youthcouncil.pk"),
  title: { default: "Youth Council Pakistan — Young Pakistan is ready to lead", template: "%s | Youth Council Pakistan" },
  description: "Youth Council Pakistan empowers young people through leadership development, climate action, youth diplomacy and research.",
  icons: { icon: "/images/logo.png" },
  openGraph: { siteName: "Youth Council Pakistan", type: "website", images: ["/images/leadership.jpg"] },
};

export const viewport: Viewport = { themeColor: "#072f1f" };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${display.variable} ${sans.variable}`} data-scroll-behavior="smooth">
      <body>
        <AuthProvider>
          <FeedbackProvider>{children}</FeedbackProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
