import "server-only";

import { lookup } from "node:dns/promises";
import { isIP } from "node:net";

// ============================================================
// Lê a página de um produto e extrai nome, foto e preço, para
// preencher o cadastro do painel a partir do link da loja.
//
// Usado só pelo painel (rota protegida pela sessão). Como o servidor
// acessa um endereço digitado, há proteções para ele não ser usado
// para acessar a rede interna: só http/https, portas padrão,
// bloqueio de IPs privados (checado a cada redirecionamento),
// tempo limite e tamanho máximo da página.
// ============================================================

const TIMEOUT_MS = 8_000;
const MAX_BYTES = 2_000_000;
const MAX_REDIRECTS = 4;

export type ProductPreview = {
  name: string;
  imageUrl: string;
  price: string;
  description: string;
  storeUrl: string;
};

export class PreviewError extends Error {}

function isPrivateIPv4(ip: string) {
  const [a, b] = ip.split(".").map(Number);

  return (
    a === 0 ||
    a === 10 ||
    a === 127 ||
    (a === 100 && b >= 64 && b <= 127) ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) ||
    (a === 198 && (b === 18 || b === 19)) ||
    a >= 224
  );
}

function isPrivateIp(ip: string) {
  if (isIP(ip) === 4) return isPrivateIPv4(ip);

  const v6 = ip.toLowerCase();
  const mapped = v6.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/);

  if (mapped) return isPrivateIPv4(mapped[1]);

  return (
    v6 === "::" ||
    v6 === "::1" ||
    v6.startsWith("fc") ||
    v6.startsWith("fd") ||
    v6.startsWith("fe8") ||
    v6.startsWith("fe9") ||
    v6.startsWith("fea") ||
    v6.startsWith("feb")
  );
}

async function assertPublicUrl(raw: string) {
  let url: URL;

  try {
    url = new URL(raw);
  } catch {
    throw new PreviewError("Link inválido.");
  }

  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new PreviewError("O link precisa começar com https://.");
  }

  if (url.port && url.port !== "80" && url.port !== "443") {
    throw new PreviewError("Link não suportado.");
  }

  if (url.username || url.password) {
    throw new PreviewError("Link não suportado.");
  }

  const host = url.hostname.replace(/^\[|\]$/g, "");

  if (host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local")) {
    throw new PreviewError("Link não suportado.");
  }

  let addresses: { address: string }[];

  try {
    addresses = isIP(host) ? [{ address: host }] : await lookup(host, { all: true });
  } catch {
    throw new PreviewError("Não encontramos esse site. Confira o link.");
  }

  if (addresses.length === 0 || addresses.some((item) => isPrivateIp(item.address))) {
    throw new PreviewError("Link não suportado.");
  }

  return url;
}

async function readLimited(response: Response) {
  if (!response.body) return "";

  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;

  while (total < MAX_BYTES) {
    const { done, value } = await reader.read();
    if (done || !value) break;
    chunks.push(value);
    total += value.length;
  }

  await reader.cancel().catch(() => undefined);

  const bytes = new Uint8Array(Math.min(total, MAX_BYTES));
  let offset = 0;

  for (const chunk of chunks) {
    const slice = chunk.subarray(0, Math.max(0, bytes.length - offset));
    bytes.set(slice, offset);
    offset += slice.length;
    if (offset >= bytes.length) break;
  }

  const contentType = response.headers.get("content-type") ?? "";
  let charset = contentType.match(/charset=([\w-]+)/i)?.[1]?.toLowerCase() ?? "utf-8";

  if (charset === "utf-8") {
    const head = new TextDecoder("latin1").decode(bytes.subarray(0, 2048));
    charset = head.match(/<meta[^>]+charset=["']?([\w-]+)/i)?.[1]?.toLowerCase() ?? "utf-8";
  }

  try {
    return new TextDecoder(charset).decode(bytes);
  } catch {
    return new TextDecoder("utf-8").decode(bytes);
  }
}

async function fetchPage(raw: string) {
  let current = raw;

  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    const url = await assertPublicUrl(current);

    let response: Response;

    try {
      response = await fetch(url, {
        redirect: "manual",
        cache: "no-store",
        signal: AbortSignal.timeout(TIMEOUT_MS),
        headers: {
          "User-Agent":
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36",
          Accept: "text/html,application/xhtml+xml",
          "Accept-Language": "pt-BR,pt;q=0.9",
        },
      });
    } catch {
      throw new PreviewError("A loja demorou demais para responder.");
    }

    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get("location");
      if (!location) break;
      current = new URL(location, url).toString();
      continue;
    }

    if (!response.ok) {
      throw new PreviewError(
        "A loja não permitiu a leitura automática. Preencha os dados à mão.",
      );
    }

    return { html: await readLimited(response), finalUrl: url.toString() };
  }

  throw new PreviewError("O link redireciona demais.");
}

// ==============================
// EXTRAÇÃO
// ==============================

function decodeEntities(value: string) {
  return value
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec) => String.fromCodePoint(Number(dec)))
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&");
}

function clean(value: unknown, max: number) {
  return typeof value === "string"
    ? decodeEntities(value).replace(/\s+/g, " ").trim().slice(0, max)
    : "";
}

function readMetaTags(html: string) {
  const meta = new Map<string, string>();

  for (const tag of html.match(/<meta\b[^>]*>/gi) ?? []) {
    const attrs: Record<string, string> = {};

    for (const match of tag.matchAll(/([a-zA-Z:_-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)) {
      attrs[match[1].toLowerCase()] = match[2] ?? match[3] ?? "";
    }

    const key = (attrs.property || attrs.name || attrs.itemprop || "").toLowerCase();
    const value = attrs.content;

    if (key && value && !meta.has(key)) meta.set(key, value);
  }

  return meta;
}

type JsonLdProduct = {
  name?: unknown;
  image?: unknown;
  description?: unknown;
  offers?: unknown;
};

function findProduct(node: unknown, depth = 0): JsonLdProduct | null {
  if (!node || typeof node !== "object" || depth > 6) return null;

  if (Array.isArray(node)) {
    for (const item of node) {
      const found = findProduct(item, depth + 1);
      if (found) return found;
    }
    return null;
  }

  const record = node as Record<string, unknown>;
  const type = record["@type"];
  const types = Array.isArray(type) ? type : [type];

  if (types.some((item) => typeof item === "string" && /product/i.test(item))) {
    return record as JsonLdProduct;
  }

  for (const key of ["@graph", "mainEntity", "itemListElement"]) {
    const found = findProduct(record[key], depth + 1);
    if (found) return found;
  }

  return null;
}

function readJsonLdProduct(html: string) {
  const scripts = html.matchAll(
    /<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi,
  );

  for (const script of scripts) {
    try {
      const product = findProduct(JSON.parse(script[1].trim()));
      if (product) return product;
    } catch {
      // JSON-LD malformado: ignora e tenta o próximo.
    }
  }

  return null;
}

function firstImage(value: unknown): string {
  if (typeof value === "string") return value;
  if (Array.isArray(value)) return firstImage(value[0]);
  if (value && typeof value === "object") {
    const record = value as Record<string, unknown>;
    return firstImage(record.url ?? record.contentUrl);
  }
  return "";
}

function offerPrice(offers: unknown): unknown {
  if (Array.isArray(offers)) return offerPrice(offers[0]);
  if (!offers || typeof offers !== "object") return undefined;

  const record = offers as Record<string, unknown>;
  const spec = record.priceSpecification;

  return (
    record.price ??
    record.lowPrice ??
    (spec && typeof spec === "object"
      ? (spec as Record<string, unknown>).price
      : undefined)
  );
}

// Converte 349.9, "349.90", "349,90" ou "1.349,90" para "349,90".
export function toBrazilianPrice(value: unknown): string {
  if (typeof value === "number" && Number.isFinite(value) && value > 0) {
    return value.toLocaleString("pt-BR", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
  }

  if (typeof value !== "string") return "";

  const raw = value.replace(/[^\d.,]/g, "");
  if (!raw) return "";

  let normalized = raw;

  if (raw.includes(",")) {
    normalized = raw.replace(/\./g, "").replace(",", ".");
  } else if ((raw.match(/\./g) ?? []).length > 1) {
    normalized = raw.replace(/\./g, "");
  }

  return toBrazilianPrice(Number(normalized));
}

function absoluteHttpUrl(value: string, base: string) {
  if (!value) return "";

  try {
    const url = new URL(decodeEntities(value.trim()), base);
    return url.protocol === "https:" || url.protocol === "http:"
      ? url.toString()
      : "";
  } catch {
    return "";
  }
}

export function simplifyTitle(title: string) {
  // "Jogo de Panelas 5 peças | Loja X" -> "Jogo de Panelas 5 peças"
  const [first] = title.split(/\s+[|–—]\s+/);
  return first.trim();
}

export async function fetchProductPreview(rawUrl: string): Promise<ProductPreview> {
  const { html, finalUrl } = await fetchPage(rawUrl.trim());

  const meta = readMetaTags(html);
  const product = readJsonLdProduct(html);
  const htmlTitle = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] ?? "";

  const name = simplifyTitle(
    clean(product?.name, 200) ||
      clean(meta.get("og:title"), 200) ||
      clean(meta.get("twitter:title"), 200) ||
      clean(htmlTitle, 200),
  ).slice(0, 120);

  const imageUrl = absoluteHttpUrl(
    firstImage(product?.image) ||
      meta.get("og:image") ||
      meta.get("og:image:secure_url") ||
      meta.get("twitter:image") ||
      "",
    finalUrl,
  );

  const price = toBrazilianPrice(
    offerPrice(product?.offers) ??
      meta.get("product:price:amount") ??
      meta.get("og:price:amount") ??
      meta.get("price"),
  );

  const description = clean(
    product?.description || meta.get("og:description") || meta.get("description"),
    600,
  );

  if (!name && !imageUrl) {
    throw new PreviewError(
      "Não encontramos os dados do produto nessa página. Preencha à mão.",
    );
  }

  return {
    name,
    imageUrl: imageUrl.length <= 2000 ? imageUrl : "",
    price,
    description,
    storeUrl: rawUrl.trim(),
  };
}
