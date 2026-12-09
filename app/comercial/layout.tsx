import type { Metadata } from "next";
import type { ReactNode } from "react";
import SiteShell from "./SiteShell";
import "./site.css";

export const metadata: Metadata = {
  title: {
    default: "VENDEON AI — Inteligência que transforma conversas em vendas",
    template: "%s | VENDEON AI",
  },
  description:
    "Conheça a proposta da VENDEON AI: uma plataforma em desenvolvimento para organizar conversas, contatos e oportunidades comerciais.",
  applicationName: "VENDEON AI",
  openGraph: {
    title: "VENDEON AI — Inteligência que transforma conversas em vendas",
    description:
      "Acompanhe o desenvolvimento de uma central de atendimento e vendas para pequenos negócios.",
    locale: "pt_BR",
    type: "website",
  },
};

export default function ComercialLayout({ children }: { children: ReactNode }) {
  return <SiteShell>{children}</SiteShell>;
}
