import {
  adminErrorResponse,
  apiResponse,
  guardAdminRequest,
  parseGiftInput,
  readJson,
} from "@/lib/admin-api";
import { createGift } from "@/lib/gifts";

// Cadastrar presente.
export async function POST(request: Request) {
  const denied = await guardAdminRequest(request);
  if (denied) return denied;

  const { input, message } = parseGiftInput(await readJson(request));

  if (!input) {
    return apiResponse(false, message, 400);
  }

  try {
    const id = await createGift(input);
    return apiResponse(true, "Presente cadastrado.", 201, { id });
  } catch (error) {
    return adminErrorResponse(error, "cadastrar presente");
  }
}
