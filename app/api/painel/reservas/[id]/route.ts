import {
  adminErrorResponse,
  apiResponse,
  guardAdminRequest,
  ID_PATTERN,
  readJson,
} from "@/lib/admin-api";
import { GIFT_STATUS, updateReservationStatus } from "@/lib/gifts";

const ALLOWED = [
  GIFT_STATUS.reserved,
  GIFT_STATUS.purchased,
  GIFT_STATUS.canceled,
] as const;

type AllowedStatus = (typeof ALLOWED)[number];

// Alterar status da reserva: Reservado, Comprado ou Cancelado.
// Cancelar libera o presente de novo na lista pública.
export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const denied = await guardAdminRequest(request);
  if (denied) return denied;

  const { id } = await context.params;

  if (!ID_PATTERN.test(id)) {
    return apiResponse(false, "Reserva inválida.", 400);
  }

  const body = await readJson(request);
  const status = typeof body?.status === "string" ? body.status : "";

  if (!(ALLOWED as readonly string[]).includes(status)) {
    return apiResponse(false, "Status inválido.", 400);
  }

  try {
    await updateReservationStatus(id, status as AllowedStatus);
    return apiResponse(true, "Status da reserva atualizado.");
  } catch (error) {
    return adminErrorResponse(error, "atualizar reserva");
  }
}
