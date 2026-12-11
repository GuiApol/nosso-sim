// ============================================================
// NOSSO SIM — Apps Script (RSVP + lista de presentes)
//
// CONFIGURAÇÃO OBRIGATÓRIA (uma vez):
//   Editor do Apps Script > Configurações do projeto (engrenagem)
//   > Propriedades do script > Adicionar propriedade
//   Nome:  DASHBOARD_TOKEN
//   Valor: um texto aleatório longo (mínimo 32 caracteres)
//   O mesmo valor deve ir em RSVP_DASHBOARD_TOKEN no servidor Next.js.
//   Nunca escreva o token neste arquivo.
// ============================================================

const GIFTS_SHEET = "Presentes";
const RESERVATIONS_SHEET = "Reservas";

const GIFT_HEADERS = [
  "id",
  "nome",
  "descricao",
  "preco",
  "imagemUrl",
  "lojaUrl",
  "categoria",
  "status",
  "criadoEm"
];

const RESERVATION_HEADERS = [
  "id",
  "giftId",
  "giftName",
  "guestName",
  "date",
  "status"
];

const STATUS_AVAILABLE = "Disponível";
const STATUS_RESERVED = "Reservado";
const STATUS_PURCHASED = "Comprado";
const STATUS_CANCELED = "Cancelado";
const STATUS_REMOVED = "Removido";

const RESERVATION_STATUSES = [
  STATUS_RESERVED,
  STATUS_PURCHASED,
  STATUS_CANCELED
];

const LIMITS = {
  id: 64,
  name: 120,
  description: 600,
  price: 40,
  category: 60,
  guestName: 80,
  url: 2000
};

// ==============================
// ENTRADA DE DADOS
// ==============================

function doPost(e) {
  try {
    const data = JSON.parse((e.postData && e.postData.contents) || "{}");

    // Reserva pública de presente
    if (data.action === "reserveGift") {
      return reserveGift(data);
    }

    // Operações administrativas protegidas (token no corpo, nunca na URL)
    if (data.action) {
      if (!isAuthorized(data.token)) {
        return createResponse({
          success: false,
          message: "Acesso não autorizado."
        });
      }

      return handleAdminAction(data);
    }

    // RSVP ORIGINAL (comportamento preservado)
    const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheets()[0];

    if (!data.name || !data.attendance) {
      return createResponse({
        success: false,
        message: "Dados obrigatórios não informados."
      });
    }

    const attendance = data.attendance === "yes" ? "Sim" : "Não";
    const guests = data.attendance === "yes"
      ? Number(data.guests || 0)
      : 0;

    sheet.appendRow([
      new Date(),
      String(data.name).trim(),
      attendance,
      guests,
      String(data.message || "").trim()
    ]);

    return createResponse({
      success: true,
      message: "Confirmação registrada."
    });

  } catch (error) {
    console.error(error);

    return createResponse({
      success: false,
      message: "Não foi possível processar a solicitação."
    });
  }
}

// ==============================
// CONSULTA DE DADOS
// ==============================

function doGet(e) {
  try {
    const action = (e.parameter && e.parameter.action) || "";

    // Lista pública de presentes (sem dados de convidados)
    if (action === "publicGifts") {
      return createResponse({
        success: true,
        gifts: getGifts().filter(gift => gift.status !== STATUS_REMOVED)
      });
    }

    // Qualquer outra ação via GET é recusada. As consultas
    // administrativas dos presentes usam POST (token no corpo).
    if (action) {
      return createResponse({
        success: false,
        message: "Ação desconhecida."
      });
    }

    // RSVP ORIGINAL (comportamento preservado)
    const token = e.parameter && e.parameter.token;

    if (!isAuthorized(token)) {
      return createResponse({
        success: false,
        message: "Acesso não autorizado."
      });
    }

    const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheets()[0];
    const values = sheet.getDataRange().getValues();

    if (values.length <= 1) {
      return createResponse({
        success: true,
        responses: []
      });
    }

    const responses = values.slice(1)
      .filter(row => row[1])
      .map((row, index) => ({
        id: index + 1,
        date: row[0] instanceof Date
          ? row[0].toISOString()
          : String(row[0] || ""),
        name: String(row[1] || ""),
        attendance: String(row[2] || ""),
        guests: Number(row[3] || 0),
        message: String(row[4] || "")
      }))
      .reverse();

    return createResponse({
      success: true,
      responses: responses
    });

  } catch (error) {
    console.error(error);

    return createResponse({
      success: false,
      message: "Não foi possível carregar os dados."
    });
  }
}

// ==============================
// AUTENTICAÇÃO
// ==============================

function isAuthorized(token) {
  const expected = PropertiesService
    .getScriptProperties()
    .getProperty("DASHBOARD_TOKEN");

  if (!expected || typeof token !== "string") {
    return false;
  }

  return safeEqual(token, expected);
}

// Comparação sem curto-circuito, para não vazar o tamanho do acerto.
function safeEqual(a, b) {
  let diff = a.length ^ b.length;
  const length = Math.max(a.length, b.length);

  for (let i = 0; i < length; i++) {
    diff |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  }

  return diff === 0;
}

// ==============================
// UTILITÁRIOS
// ==============================

// Remove do início os símbolos que fazem a planilha tratar o texto como
// fórmula (= + - @). Só formatar a célula como texto NÃO impede isso:
// testado em 11/12/2026, "=1+1" foi gravado como 2.
function clean(value, max) {
  return String(value === undefined || value === null ? "" : value)
    .replace(/[\u0000-\u001f\u007f]/g, " ")
    .trim()
    .replace(/^[=+\-@\s]+/, "")
    .slice(0, max);
}

// Não depende da classe URL (indisponível no Apps Script).
function isValidHttpUrl(value) {
  return (
    typeof value === "string" &&
    value.length > 0 &&
    value.length <= LIMITS.url &&
    /^https?:\/\/[^\s<>"'\\]+$/i.test(value)
  );
}

function withLock(callback) {
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);

  try {
    return callback();
  } finally {
    lock.releaseLock();
  }
}

// Grava a linha como texto puro (evita que números e datas sejam
// convertidos). A proteção contra fórmulas fica em clean().
function writeRow(sheet, rowNumber, startColumn, values) {
  const range = sheet.getRange(rowNumber, startColumn, 1, values.length);
  range.setNumberFormat("@");
  range.setValues([values]);
}

function appendTextRow(sheet, values) {
  writeRow(sheet, sheet.getLastRow() + 1, 1, values);
}

function findRowIndexById(values, id) {
  return values.findIndex((row, index) =>
    index > 0 && String(row[0]) === id
  );
}

function isActiveReservation(status) {
  return status === STATUS_RESERVED || status === STATUS_PURCHASED;
}

function fail(message) {
  return createResponse({ success: false, message: message });
}

// ==============================
// CRIAÇÃO DAS ABAS
// ==============================

function getOrCreateSheet(name, headers) {
  const spreadsheet = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = spreadsheet.getSheetByName(name);

  if (!sheet) {
    sheet = spreadsheet.insertSheet(name);
    sheet.appendRow(headers);
    sheet.setFrozenRows(1);
  }

  return sheet;
}

function getGiftSheet() {
  return getOrCreateSheet(GIFTS_SHEET, GIFT_HEADERS);
}

function getReservationSheet() {
  return getOrCreateSheet(RESERVATIONS_SHEET, RESERVATION_HEADERS);
}

// ==============================
// LEITURA DOS PRESENTES
// ==============================

function getGifts() {
  const sheet = getGiftSheet();
  const values = sheet.getDataRange().getValues();

  if (values.length <= 1) return [];

  return values.slice(1)
    .filter(row => row[0])
    .map(row => ({
      id: String(row[0]),
      name: String(row[1] || ""),
      description: String(row[2] || ""),
      price: String(row[3] || ""),
      imageUrl: String(row[4] || ""),
      storeUrl: String(row[5] || ""),
      category: String(row[6] || ""),
      status: String(row[7] || STATUS_AVAILABLE),
      createdAt: row[8] instanceof Date
        ? row[8].toISOString()
        : String(row[8] || "")
    }));
}

// ==============================
// LEITURA DAS RESERVAS
// ==============================

function getReservations() {
  const sheet = getReservationSheet();
  const values = sheet.getDataRange().getValues();

  if (values.length <= 1) return [];

  return values.slice(1)
    .filter(row => row[0])
    .map(row => ({
      id: String(row[0]),
      giftId: String(row[1]),
      giftName: String(row[2] || ""),
      guestName: String(row[3] || ""),
      date: row[4] instanceof Date
        ? row[4].toISOString()
        : String(row[4] || ""),
      status: String(row[5] || "")
    }))
    .reverse();
}

// ==============================
// RESERVA PÚBLICA
// ==============================

function reserveGift(data) {
  const giftId = clean(data.giftId, LIMITS.id);
  const guestName = clean(data.guestName, LIMITS.guestName);

  if (!giftId || !guestName) {
    return fail("Informe o presente e seu nome.");
  }

  try {
    return withLock(function () {
      const giftSheet = getGiftSheet();
      const giftValues = giftSheet.getDataRange().getValues();
      const giftIndex = findRowIndexById(giftValues, giftId);

      if (
        giftIndex === -1 ||
        String(giftValues[giftIndex][7] || STATUS_AVAILABLE) !==
          STATUS_AVAILABLE
      ) {
        return fail("Este presente não está mais disponível.");
      }

      appendTextRow(getReservationSheet(), [
        Utilities.getUuid(),
        giftId,
        String(giftValues[giftIndex][1] || ""),
        guestName,
        new Date().toISOString(),
        STATUS_RESERVED
      ]);

      giftSheet.getRange(giftIndex + 1, 8).setValue(STATUS_RESERVED);

      return createResponse({
        success: true,
        message: "Presente reservado com sucesso."
      });
    });
  } catch (error) {
    console.error(error);

    return fail("Não foi possível realizar a reserva.");
  }
}

// ==============================
// AÇÕES ADMINISTRATIVAS
// ==============================

function handleAdminAction(data) {
  switch (data.action) {
    case "adminData":
      return createResponse({
        success: true,
        gifts: getGifts(),
        reservations: getReservations()
      });

    case "createGift":
      return createGift(data);

    case "updateGift":
      return updateGift(data);

    case "deleteGift":
      return deleteGift(data);

    case "updateReservationStatus":
      return updateReservationStatus(data);

    default:
      return fail("Ação administrativa desconhecida.");
  }
}

// ==============================
// CADASTRAR PRESENTE
// ==============================

function createGift(data) {
  const name = clean(data.name, LIMITS.name);
  const imageUrl = String(data.imageUrl || "").trim();
  const storeUrl = String(data.storeUrl || "").trim();

  if (!name || !isValidHttpUrl(imageUrl)) {
    return fail("Informe o nome e uma URL válida para a imagem.");
  }

  if (storeUrl && !isValidHttpUrl(storeUrl)) {
    return fail("Informe uma URL válida para a loja.");
  }

  return withLock(function () {
    const id = Utilities.getUuid();

    appendTextRow(getGiftSheet(), [
      id,
      name,
      clean(data.description, LIMITS.description),
      clean(data.price, LIMITS.price),
      imageUrl,
      storeUrl,
      clean(data.category, LIMITS.category),
      STATUS_AVAILABLE,
      new Date().toISOString()
    ]);

    return createResponse({
      success: true,
      message: "Presente cadastrado.",
      id: id
    });
  });
}

// ==============================
// EDITAR PRESENTE
// ==============================

function updateGift(data) {
  const id = clean(data.id, LIMITS.id);

  if (!id) {
    return fail("ID do presente não informado.");
  }

  return withLock(function () {
    const sheet = getGiftSheet();
    const values = sheet.getDataRange().getValues();
    const rowIndex = findRowIndexById(values, id);

    if (rowIndex === -1) {
      return fail("Presente não encontrado.");
    }

    const row = values[rowIndex];

    const name = data.name !== undefined
      ? clean(data.name, LIMITS.name)
      : String(row[1]);

    const description = data.description !== undefined
      ? clean(data.description, LIMITS.description)
      : String(row[2]);

    const price = data.price !== undefined
      ? clean(data.price, LIMITS.price)
      : String(row[3]);

    const imageUrl = data.imageUrl !== undefined
      ? String(data.imageUrl).trim()
      : String(row[4]);

    const storeUrl = data.storeUrl !== undefined
      ? String(data.storeUrl).trim()
      : String(row[5]);

    const category = data.category !== undefined
      ? clean(data.category, LIMITS.category)
      : String(row[6]);

    if (!name || !isValidHttpUrl(imageUrl)) {
      return fail("Nome ou URL da imagem inválidos.");
    }

    if (storeUrl && !isValidHttpUrl(storeUrl)) {
      return fail("URL da loja inválida.");
    }

    writeRow(sheet, rowIndex + 1, 2, [
      name,
      description,
      price,
      imageUrl,
      storeUrl,
      category
    ]);

    return createResponse({
      success: true,
      message: "Presente atualizado."
    });
  });
}

// ==============================
// REMOVER PRESENTE
// ==============================

function deleteGift(data) {
  const id = clean(data.id, LIMITS.id);

  if (!id) {
    return fail("ID do presente não informado.");
  }

  return withLock(function () {
    const sheet = getGiftSheet();
    const values = sheet.getDataRange().getValues();
    const rowIndex = findRowIndexById(values, id);

    if (rowIndex === -1) {
      return fail("Presente não encontrado.");
    }

    // Mantém o histórico: apenas oculta o presente da lista pública.
    sheet.getRange(rowIndex + 1, 8).setValue(STATUS_REMOVED);

    return createResponse({
      success: true,
      message: "Presente removido da lista."
    });
  });
}

// ==============================
// ATUALIZAR STATUS DA RESERVA
// ==============================

function updateReservationStatus(data) {
  const id = clean(data.id, LIMITS.id);
  const status = clean(data.status, 20);

  if (!id || RESERVATION_STATUSES.indexOf(status) === -1) {
    return fail("Reserva ou status inválido.");
  }

  return withLock(function () {
    const reservationSheet = getReservationSheet();
    const reservationValues = reservationSheet.getDataRange().getValues();
    const reservationIndex = findRowIndexById(reservationValues, id);

    if (reservationIndex === -1) {
      return fail("Reserva não encontrada.");
    }

    const giftId = String(reservationValues[reservationIndex][1]);

    const giftSheet = getGiftSheet();
    const giftValues = giftSheet.getDataRange().getValues();
    const giftIndex = findRowIndexById(giftValues, giftId);

    const currentGiftStatus = giftIndex === -1
      ? ""
      : String(giftValues[giftIndex][7] || STATUS_AVAILABLE);

    // Outra reserva ativa para o mesmo presente (evita reserva dupla
    // ao reativar uma reserva antiga já cancelada).
    const hasOtherActiveReservation = reservationValues.some(
      (row, index) =>
        index > 0 &&
        index !== reservationIndex &&
        String(row[1]) === giftId &&
        isActiveReservation(String(row[5]))
    );

    if (status !== STATUS_CANCELED && hasOtherActiveReservation) {
      return fail("Já existe outra reserva ativa para este presente.");
    }

    reservationSheet.getRange(reservationIndex + 1, 6).setValue(status);

    // Presentes removidos da lista nunca voltam a aparecer por aqui.
    if (giftIndex !== -1 && currentGiftStatus !== STATUS_REMOVED) {
      let nextGiftStatus = status;

      if (status === STATUS_CANCELED) {
        nextGiftStatus = hasOtherActiveReservation
          ? currentGiftStatus
          : STATUS_AVAILABLE;
      }

      giftSheet.getRange(giftIndex + 1, 8).setValue(nextGiftStatus);
    }

    return createResponse({
      success: true,
      message: "Status da reserva atualizado."
    });
  });
}

// ==============================
// RESPOSTA JSON
// ==============================

function createResponse(data) {
  return ContentService
    .createTextOutput(JSON.stringify(data))
    .setMimeType(ContentService.MimeType.JSON);
}
