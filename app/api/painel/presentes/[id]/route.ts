import {
  adminErrorResponse,
  apiResponse,
  guardAdminRequest,
  ID_PATTERN,
  parseGiftInput,
  readJson,
} from "@/lib/admin-api";
import { deleteGift, updateGift } from "@/lib/gifts";

type Context = {
  params: Promise<{ id: string }>;
};

// Editar presente.
export async function PUT(request: Request, context: Context) {
  const denied = await guardAdminRequest(request);
  if (denied) return denied;

  const { id } = await context.params;

  if (!ID_PATTERN.test(id)) {
    return apiResponse(false, "Presente inválido.", 400);
  }

  const { input, message } = parseGiftInput(await readJson(request));

  if (!input) {
    return apiResponse(false, message, 400);
  }

  try {
    await updateGift(id, input);
    return apiResponse(true, "Presente atualizado.");
  } catch (error) {
    return adminErrorResponse(error, "editar presente");
  }
}

// Remover da lista pública. A linha continua na planilha com o status
// "Removido", preservando o histórico das reservas.
export async function DELETE(request: Request, context: Context) {
  const denied = await guardAdminRequest(request);
  if (denied) return denied;

  const { id } = await context.params;

  if (!ID_PATTERN.test(id)) {
    return apiResponse(false, "Presente inválido.", 400);
  }

  try {
    await deleteGift(id);
    return apiResponse(true, "Presente removido da lista.");
  } catch (error) {
    return adminErrorResponse(error, "remover presente");
  }
}
