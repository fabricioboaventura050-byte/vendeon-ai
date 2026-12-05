"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";

const links = [
  ["Início", "/comercial"],
  ["Funcionalidades", "/comercial/funcionalidades"],
  ["Planos", "/comercial/planos"],
  ["Sobre", "/comercial/sobre"],
  ["Ajuda", "/comercial/ajuda"],
  ["Academy", "/comercial/academy"],
  ["FAQ", "/comercial/faq"],
];

export default function SiteShell({ children }: { children: ReactNode }) {
  const [menuOpen, setMenuOpen] = useState(false);
  return (
    <div className="comercial-site">
      <a className="skip-link" href="#conteudo">Pular para o conteúdo</a>
      <header className="site-header">
        <div className="site-header-inner">
          <Link className="site-brand" href="/comercial" aria-label="VENDEON AI, início">
            <span className="brand-symbol" aria-hidden="true">V</span>
            <span>VENDEON <b>AI</b></span>
          </Link>
          <button
            className="menu-toggle"
            type="button"
            aria-expanded={menuOpen}
            aria-controls="site-navigation"
            onClick={() => setMenuOpen((open) => !open)}
          >
            {menuOpen ? "Fechar menu" : "Menu"}
          </button>
          <nav id="site-navigation" className={menuOpen ? "site-nav is-open" : "site-nav"} aria-label="Navegação principal">
            {links.map(([label, href]) => (
              <Link key={href} href={href} onClick={() => setMenuOpen(false)}>{label}</Link>
            ))}
            <Link className="nav-cta" href="/comercial/pre-lancamento" onClick={() => setMenuOpen(false)}>Pré-lançamento <span aria-hidden="true">↗</span></Link>
          </nav>
        </div>
      </header>
      <main id="conteudo">{children}</main>
      <footer className="site-footer">
        <div className="footer-inner">
          <Link className="site-brand footer-brand" href="/comercial">
            <span className="brand-symbol" aria-hidden="true">V</span>
            <span>VENDEON <b>AI</b></span>
          </Link>
          <p>Inteligência que transforma conversas em vendas.</p>
          <div className="footer-links">
            <Link href="/comercial/planos">Planos em estudo</Link>
            <Link href="/comercial/faq">Perguntas frequentes</Link>
            <Link href="/comercial/pre-lancamento">Pré-lançamento</Link>
          </div>
          <small>© 2026 VENDEON AI · Marca e oferta em fase de validação.</small>
        </div>
      </footer>
    </div>
  );
}
