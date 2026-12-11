"use client";

import { Bookmark, ChevronDown } from "lucide-react";
import { useEffect, useRef, useState } from "react";

// ============================================================
// Botão "+ Lista Nosso Sim" para a barra de favoritos do navegador.
//
// Na página de um produto, ele lê nome, foto, preço e link (dados
// públicos da própria página, no navegador de quem clica) e abre o
// painel com o cadastro preenchido. Não envia nada a lugar nenhum:
// só abre uma nova aba do painel com esses dados no endereço.
// O cadastro só acontece quando os noivos clicam em "Cadastrar".
// ============================================================

function buildScript(origin: string) {
  const code = `(()=>{
const q=s=>document.querySelector(s);
const m=n=>(q('meta[property="'+n+'"]')||q('meta[name="'+n+'"]')||q('meta[itemprop="'+n+'"]')||{}).content||"";
const f=o=>{if(!o||typeof o!=="object")return null;if(Array.isArray(o)){for(const i of o){const r=f(i);if(r)return r}return null}const t=[].concat(o["@type"]||[]);if(t.some(x=>/product/i.test(String(x))))return o;return f(o["@graph"])||f(o.mainEntity)};
let p=null;document.querySelectorAll('script[type="application/ld+json"]').forEach(s=>{if(!p){try{p=f(JSON.parse(s.textContent))}catch(e){}}});
const img=v=>typeof v==="string"?v:Array.isArray(v)?img(v[0]):v&&typeof v==="object"?img(v.url||v.contentUrl):"";
const off=o=>Array.isArray(o)?off(o[0]):o&&typeof o==="object"?(o.price||o.lowPrice||(o.priceSpecification||{}).price||""):"";
const abs=v=>{try{return v?new URL(v,location.href).href:""}catch(e){return ""}};
const name=(p&&p.name)||m("og:title")||m("twitter:title")||document.title;
const foto=abs(img(p&&p.image)||m("og:image")||m("og:image:secure_url")||m("twitter:image")||(q("#landingImage")||{}).src);
const preco=off(p&&p.offers)||m("product:price:amount")||m("og:price:amount")||m("price")||((q(".a-price .a-offscreen")||{}).textContent||"");
const u=new URL(${JSON.stringify(origin)}+"/painel/presentes");
const set=(k,v)=>{v=String(v||"").replace(/\\s+/g," ").trim();if(v)u.searchParams.set(k,v.slice(0,2000))};
set("novo","1");set("n",name);set("f",foto);set("p",preco);set("l",location.href);
window.open(u.href,"_blank");
})();`;

  return `javascript:${encodeURIComponent(code.replace(/\n/g, ""))}`;
}

export function StoreButton() {
  const [open, setOpen] = useState(false);
  const linkRef = useRef<HTMLAnchorElement>(null);

  // O React bloqueia "javascript:" em href; definimos direto no elemento.
  useEffect(() => {
    if (open && linkRef.current) {
      linkRef.current.setAttribute("href", buildScript(window.location.origin));
    }
  }, [open]);

  return (
    <section className="mt-10 rounded-[2rem] border border-black/10 bg-white shadow-lg shadow-black/5">
      <button
        type="button"
        aria-expanded={open}
        aria-controls="store-button-help"
        onClick={() => setOpen((value) => !value)}
        className="flex w-full items-center justify-between gap-4 px-6 py-5 text-left sm:px-8"
      >
        <span className="flex items-center gap-4">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#7c8465]/15 text-[#4f5640]">
            <Bookmark aria-hidden="true" className="h-5 w-5" />
          </span>
          <span>
            <span className="block font-semibold text-[#262626]">
              Cadastrar direto da loja (no computador)
            </span>
            <span className="block text-sm text-[#777]">
              Um botão nos favoritos que traz nome, foto e preço do produto.
            </span>
          </span>
        </span>
        <ChevronDown
          aria-hidden="true"
          className={`h-5 w-5 shrink-0 text-[#777] transition ${open ? "rotate-180" : ""}`}
        />
      </button>

      {open && (
        <div
          id="store-button-help"
          className="grid gap-8 border-t border-black/10 px-6 py-7 sm:px-8 lg:grid-cols-[auto_1fr] lg:items-center"
        >
          <div className="text-center">
            <a
              ref={linkRef}
              href="#"
              onClick={(event) => {
                event.preventDefault();
                window.alert(
                  "Arraste este botão para a barra de favoritos do navegador. Depois, use-o na página de um produto.",
                );
              }}
              className="inline-flex min-h-12 cursor-grab items-center justify-center gap-2 rounded-full bg-[#6d1f32] px-7 text-sm font-semibold text-white shadow-lg shadow-[#6d1f32]/20 active:cursor-grabbing"
            >
              + Lista Nosso Sim
            </a>
            <p className="mt-3 text-xs text-[#888]">
              ↑ Arraste para a barra de favoritos
            </p>
          </div>

          <ol className="list-decimal space-y-2 pl-5 text-sm leading-6 text-[#555]">
            <li>
              Mostre a barra de favoritos: <strong>Ctrl + Shift + B</strong>{" "}
              (Chrome e Edge).
            </li>
            <li>
              <strong>Arraste</strong> o botão “+ Lista Nosso Sim” até a barra.
              Basta fazer isso uma vez.
            </li>
            <li>
              Abra o produto na loja (Magalu, Amazon, Tok&amp;Stok…) e clique
              no favorito <strong>“+ Lista Nosso Sim”</strong>.
            </li>
            <li>
              O painel abre em outra aba com tudo preenchido. Confira e clique
              em <strong>Cadastrar presente</strong>.
            </li>
          </ol>
        </div>
      )}
    </section>
  );
}
