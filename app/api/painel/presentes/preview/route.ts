import {
  apiResponse,
  guardAdminRequest,
  readJson,
} from "@/lib/admin-api";
import {
  fetchProductPreview,
  PreviewError,
} from "@/lib/product-preview";

// Lê a página do produto e devolve nome, foto e preço para pré-preencher
// o cadastro. Não grava nada na planilha.
export async function POST(request: Request) {
  const denied = await guardAdminRequest(request);
  if (denied) return denied;

  const body = await readJson(request);
  const url = typeof body?.url === "string" ? body.url.trim() : "";

  if (!url || url.length > 2000) {
    return apiResponse(false, "Cole o link do produto.", 400);
  }

  try {
    const preview = await fetchProductPreview(url);
    return apiResponse(true, "Dados encontrados.", 200, { preview });
  } catch (error) {
    if (error instanceof PreviewError) {
      return apiResponse(false, error.message, 422);
    }

    console.error("Erro ao ler o produto:", error);

    return apiResponse(
      false,
      "Não conseguimos ler essa página. Preencha os dados à mão.",
      422,
    );
  }
}
