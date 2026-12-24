import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "AI Animation Studio — Virtual Agent Office",
  description:
    "Không gian văn phòng ảo trực quan cho 5 AI Agent phối hợp sản xuất video hoạt hình 2D kể chuyện 3–4 phút.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="vi">
      <body className="bg-[#0B0F1A] text-slate-100 font-sans antialiased selection:bg-amber-400/30 selection:text-amber-200 overflow-hidden">
        {children}
      </body>
    </html>
  );
}
