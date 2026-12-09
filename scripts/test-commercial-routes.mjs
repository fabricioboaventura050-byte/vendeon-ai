import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

const root = process.cwd();
const routes = [
  ["/comercial", "app/comercial/page.tsx"],
  ["/comercial/academy", "app/comercial/academy/page.tsx"],
  ["/comercial/agentes", "app/comercial/agentes/page.tsx"],
  ["/comercial/ajuda", "app/comercial/ajuda/page.tsx"],
  ["/comercial/faq", "app/comercial/faq/page.tsx"],
  ["/comercial/funcionalidades", "app/comercial/funcionalidades/page.tsx"],
  ["/comercial/partners", "app/comercial/partners/page.tsx"],
  ["/comercial/planos", "app/comercial/planos/page.tsx"],
  ["/comercial/pre-lancamento", "app/comercial/pre-lancamento/page.tsx"],
  ["/comercial/privacidade", "app/comercial/privacidade/page.tsx"],
  ["/comercial/security", "app/comercial/security/page.tsx"],
  ["/comercial/sobre", "app/comercial/sobre/page.tsx"],
  ["/comercial/support", "app/comercial/support/page.tsx"],
  ["/comercial/termos", "app/comercial/termos/page.tsx"],
];
const known = new Set(routes.map(([route]) => route));
const read = (path) => readFileSync(join(root, path), "utf8");
const failures = [];
const check = (condition, message) => {
  if (!condition) failures.push(message);
};

for (const [route, file] of routes) {
  check(existsSync(join(root, file)), route + ": arquivo não encontrado (" + file + ")");
  if (!existsSync(join(root, file))) continue;
  const source = read(file);
  check((source.match(/<h1(?:\s|>)/g) || []).length === 1, route + ": deve ter exatamente um H1");
  check(/export\s+const\s+metadata\b/.test(source), route + ": metadados SEO ausentes");
  check(/title\s*:/.test(source) && /description\s*:/.test(source), route + ": título ou descrição SEO ausente");

  for (const match of source.matchAll(/href\s*=\s*(["'])(.*?)\1/g)) {
    const href = match[2];
    if (href.startsWith("/comercial")) {
      const pathname = href.split(/[?#]/, 1)[0].replace(/\/$/, "") || "/comercial";
      check(known.has(pathname), route + ": destino comercial sem rota: " + href);
    } else if (href === "/") {
      check(existsSync(join(root, "app/page.tsx")), route + ": destino raiz do produto ausente");
    }
  }
}

const shell = read("app/comercial/SiteShell.tsx");
check(/className="skip-link"/.test(shell), "Navegação acessível: link para pular ao conteúdo ausente");
check(/<main\s+id="conteudo"/.test(shell), "Navegação acessível: região principal nomeada ausente");
check(/aria-expanded=\{menuOpen\}/.test(shell), "Menu móvel: aria-expanded ausente");
check(/aria-controls="site-navigation"/.test(shell), "Menu móvel: aria-controls ausente");
check(/aria-label="Navegação principal"/.test(shell), "Navegação principal sem nome acessível");

const css = read("app/comercial/site.css");
check(/@media\s*\(max-width:\s*900px\)/.test(css), "CSS responsivo: breakpoint para telas médias ausente");
check(/@media\s*\(max-width:\s*700px\)/.test(css), "CSS responsivo: breakpoint para celular ausente");
check(/:focus-visible|:focus\b/.test(css), "Acessibilidade: estilo de foco visível ausente");
check(/prefers-reduced-motion/.test(css), "Acessibilidade: preferência por movimento reduzido ausente");
check(/\.comercial-site\{--v-green:/.test(css), "CSS: variáveis de marca devem ficar escopadas no site comercial");
check(!/(?:^|})\s*:root\s*\{/.test(css), "CSS: não deve alterar variáveis globais de outras áreas");
check(!/(?:^|})\s*\.(?:eyebrow|active|avatar|breadcrumb)\b/.test(css), "CSS: classes compartilhadas não devem vazar para o painel principal");

const plans = read("app/comercial/planos/page.tsx");
for (const price of ["59,90", "129,90", "249,90"]) {
  check(plans.includes(price), "Planos: valor de referência ausente (" + price + ")");
}
check(/não há contratação|não está disponível para compra/i.test(plans), "Planos: aviso de indisponibilidade ausente");

const waitlist = read("app/comercial/pre-lancamento/page.tsx");
check(/<fieldset\s+disabled/.test(waitlist), "Pré-lançamento: formulário demonstrativo não está desativado");
check(/não coleta dados pessoais|não aceita nem envia informações/i.test(waitlist), "Pré-lançamento: aviso de não coleta ausente");

const agents = read("app/comercial/agentes/page.tsx");
check(/execução por IA está desativada|Nenhum agente está respondendo/i.test(agents), "Agentes: estado de IA desativada não está explícito");

if (failures.length) {
  console.error("Falhas nos testes de rotas comerciais:");
  for (const failure of failures) console.error("- " + failure);
  process.exitCode = 1;
} else {
  console.log("Sucesso: 14 rotas, SEO básico, navegação, responsividade, acessibilidade e estados sem cobrança/IA validados.");
}
