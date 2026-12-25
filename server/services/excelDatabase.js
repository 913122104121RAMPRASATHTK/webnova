import ExcelJS from 'exceljs';
import JSZip from 'jszip';
import { access, readFile, rename, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const workbookPath = process.env.WEBNOVA_WORKBOOK_PATH
  ? resolve(projectRoot, process.env.WEBNOVA_WORKBOOK_PATH)
  : resolve(projectRoot, 'Temprovary_Database.xlsx');
const requiredSheets = ['Product_Details', 'Signup_Info', 'Login_Status', 'Placed_Order'];
const requiredHeaders = {
  Product_Details: ['ProductId', 'ProductName', 'ProductPrice', 'ProductMRP', 'OfferPrice'],
  Signup_Info: ['UserId', 'Owner_Name', 'Address', 'Phone_No', 'CreatedAt'],
  Login_Status: ['UserId', 'Login_Status', 'Last_Login', 'Logout_Time'],
  Placed_Order: ['OrderId', 'Owner_Name', 'Address', 'Phone_No', 'Items', 'Price', 'Quantity', 'Payment_Status', 'Payment_Method', 'Order_Date'],
};
const MAX_PRODUCT_QUANTITY = 10;
let writeQueue = Promise.resolve();

export class ExcelDatabaseError extends Error {
  constructor(message, status = 500, code = 'EXCEL_DATABASE_ERROR') {
    super(message);
    this.name = 'ExcelDatabaseError';
    this.status = status;
    this.code = code;
  }
}

function valueOf(cell) {
  const value = cell?.value;
  if (value && typeof value === 'object') {
    if ('result' in value) return value.result;
    if (Array.isArray(value.richText)) return value.richText.map((part) => part.text).join('');
    if ('text' in value) return value.text;
  }
  return value;
}

function columnNumber(letters) {
  return [...letters].reduce((number, letter) => number * 26 + letter.charCodeAt(0) - 64, 0);
}

function hydrateExcelJsTables(workbook) {
  for (const sheet of workbook.worksheets) {
    for (const table of Object.values(sheet.tables)) {
      const model = table.model;
      const match = /^([A-Z]+)(\d+):([A-Z]+)(\d+)$/.exec(model.tableRef || '');
      if (!match) continue;
      const firstRow = Number(match[2]);
      const lastRow = Number(match[4]) - (model.totalsRow ? 1 : 0);
      const firstColumn = columnNumber(match[1]);
      const rows = [];
      for (let rowNumber = firstRow + (model.headerRow ? 1 : 0); rowNumber <= lastRow; rowNumber += 1) {
        const values = [];
        for (let offset = 0; offset < model.columns.length; offset += 1) {
          values.push(valueOf(sheet.getRow(rowNumber).getCell(firstColumn + offset)) ?? null);
        }
        rows.push(values);
      }
      table.model = { ...model, ref: model.tableRef, rows };
    }
  }
}

function headerMap(sheet, sheetName) {
  const headers = new Map();
  sheet.getRow(1).eachCell((cell, column) => {
    const name = String(valueOf(cell) ?? '').trim();
    if (name) headers.set(name, column);
  });
  const missing = requiredHeaders[sheetName].filter((name) => !headers.has(name));
  if (missing.length) {
    throw new ExcelDatabaseError(`${sheetName} is missing required columns: ${missing.join(', ')}`, 503, 'INVALID_WORKBOOK');
  }
  return headers;
}

function validateWorkbook(workbook) {
  const names = workbook.worksheets.map((sheet) => sheet.name);
  const missing = requiredSheets.filter((name) => !names.includes(name));
  if (missing.length) {
    throw new ExcelDatabaseError(`Workbook is missing required worksheet(s): ${missing.join(', ')}`, 503, 'INVALID_WORKBOOK');
  }
  for (const name of requiredSheets) headerMap(workbook.getWorksheet(name), name);
}

async function loadWorkbook() {
  try {
    await access(workbookPath);
  } catch (error) {
    if (error.code === 'ENOENT') {
      throw new ExcelDatabaseError('The local workbook Temprovary_Database.xlsx was not found in the WebNova project root.', 503, 'WORKBOOK_NOT_FOUND');
    }
    throw new ExcelDatabaseError('The local workbook could not be accessed. Check its file permissions.', 503, 'WORKBOOK_ACCESS');
  }

  try {
    const source = await readFile(workbookPath);
    // ExcelJS expects worksheet table relationships to use relative targets.
    // Normalize the absolute targets in memory; the source workbook is unchanged
    // until a successful order is written.
    const zip = await JSZip.loadAsync(source);
    const relNames = Object.keys(zip.files).filter((name) => /^xl\/worksheets\/_rels\/[^/]+\.xml\.rels$/.test(name));
    for (const name of relNames) {
      const relationshipFile = zip.file(name);
      if (!relationshipFile) continue;
      const xml = await relationshipFile.async('string');
      const normalized = xml.replaceAll('Target="/xl/tables/', 'Target="../tables/');
      if (normalized !== xml) zip.file(name, normalized);
    }
    const normalizedSource = await zip.generateAsync({ type: 'nodebuffer' });
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(normalizedSource);
    hydrateExcelJsTables(workbook);
    validateWorkbook(workbook);
    return workbook;
  } catch (error) {
    if (error instanceof ExcelDatabaseError) throw error;
    throw new ExcelDatabaseError('The Excel workbook could not be read. Check that it is a valid .xlsx file and is closed in Excel.', 503, 'WORKBOOK_READ_FAILED');
  }
}

function toNumber(value, label, rowNumber, { optional = false } = {}) {
  if (value === null || value === undefined || String(value).trim() === '') {
    if (optional) return null;
    throw new ExcelDatabaseError(`Product_Details row ${rowNumber} has no numeric ${label}.`, 503, 'INVALID_PRODUCT_DATA');
  }
  const number = typeof value === 'number' ? value : Number(String(value).replaceAll(',', '').trim());
  if (!Number.isFinite(number) || number < 0) {
    throw new ExcelDatabaseError(`Product_Details row ${rowNumber} has an invalid ${label}.`, 503, 'INVALID_PRODUCT_DATA');
  }
  return number;
}

function productsFromWorkbook(workbook) {
  const sheet = workbook.getWorksheet('Product_Details');
  const columns = headerMap(sheet, 'Product_Details');
  const products = [];
  const seen = new Set();
  for (let rowNumber = 2; rowNumber <= sheet.rowCount; rowNumber += 1) {
    const row = sheet.getRow(rowNumber);
    const productId = String(valueOf(row.getCell(columns.get('ProductId'))) ?? '').trim();
    const productName = String(valueOf(row.getCell(columns.get('ProductName'))) ?? '').trim();
    if (!productId && !productName) continue;
    if (!productId || !productName) {
      throw new ExcelDatabaseError(`Product_Details row ${rowNumber} needs both ProductId and ProductName.`, 503, 'INVALID_PRODUCT_DATA');
    }
    if (seen.has(productId)) {
      throw new ExcelDatabaseError(`Product_Details contains duplicate ProductId ${productId}.`, 503, 'DUPLICATE_PRODUCT_ID');
    }
    seen.add(productId);
    const productPrice = toNumber(valueOf(row.getCell(columns.get('ProductPrice'))), 'ProductPrice', rowNumber);
    const productMRP = toNumber(valueOf(row.getCell(columns.get('ProductMRP'))), 'ProductMRP', rowNumber);
    const offerCell = valueOf(row.getCell(columns.get('OfferPrice')));
    const listedOffer = toNumber(offerCell, 'OfferPrice', rowNumber, { optional: true });
    if (listedOffer !== null && listedOffer > 0 && listedOffer > productMRP) {
      throw new ExcelDatabaseError(`Product_Details row ${rowNumber} has an OfferPrice above ProductMRP.`, 503, 'INVALID_PRODUCT_DATA');
    }
    products.push({
      productId,
      productName,
      productPrice,
      productMRP,
      offerPrice: listedOffer && listedOffer > 0 ? listedOffer : productPrice,
    });
  }
  return products;
}

export async function readProducts() {
  const workbook = await loadWorkbook();
  return productsFromWorkbook(workbook);
}

function readableOrderItems(value) {
  if (typeof value !== 'string') return value == null ? '' : String(value);
  try {
    const parsed = JSON.parse(value);
    if (Array.isArray(parsed?.items)) {
      return parsed.items.map((item) => String(item?.productName ?? '').trim()).filter(Boolean).join(', ');
    }
  } catch { /* New order rows already contain a readable product-name list. */ }
  return value;
}

function orderDateValue(value) {
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value.toISOString();
  if (typeof value === 'number' && Number.isFinite(value)) {
    const date = new Date(Date.UTC(1899, 11, 30) + value * 86400000);
    return Number.isNaN(date.getTime()) ? null : date.toISOString();
  }
  return value == null || value === '' ? null : value;
}

export async function readOrders() {
  const workbook = await loadWorkbook();
  const sheet = workbook.getWorksheet('Placed_Order');
  const columns = orderColumns(sheet);
  const records = [];
  for (let rowNumber = 2; rowNumber <= sheet.rowCount; rowNumber += 1) {
    const row = sheet.getRow(rowNumber);
    const values = columns.map((column) => valueOf(row.getCell(column)));
    if (values.every((value) => value == null || value === '')) continue;
    records.push({
      OrderId: String(values[0] ?? ''),
      Owner_Name: String(values[1] ?? ''),
      Address: String(values[2] ?? ''),
      Phone_No: String(values[3] ?? ''),
      Items: readableOrderItems(values[4]),
      Price: values[5] == null || values[5] === '' ? null : Number(values[5]),
      Quantity: values[6] == null || values[6] === '' ? null : Number(values[6]),
      Payment_Status: String(values[7] ?? ''),
      Payment_Method: String(values[8] ?? ''),
      Order_Date: orderDateValue(values[9]),
    });
  }
  return records;
}

function orderColumns(sheet) {
  const columns = headerMap(sheet, 'Placed_Order');
  const names = requiredHeaders.Placed_Order;
  return names.map((name) => columns.get(name));
}

function readStoredRequestId(row, columns) {
  const note = row.getCell(columns[0]).note;
  const noteText = typeof note === 'string' ? note : '';
  const prefix = 'WebNova request ID: ';
  if (noteText.startsWith(prefix)) return noteText.slice(prefix.length);

  // Keep recognizing orders written before Items became a readable name list.
  const raw = valueOf(row.getCell(columns[4]));
  if (typeof raw !== 'string') return null;
  try {
    return JSON.parse(raw)?.requestId || null;
  } catch {
    return null;
  }
}

function getExistingRequest(sheet, requestId, columns) {
  for (let rowNumber = 2; rowNumber <= sheet.rowCount; rowNumber += 1) {
    const row = sheet.getRow(rowNumber);
    if (readStoredRequestId(row, columns) !== requestId) continue;
    let parsedItems = [];
    try {
      parsedItems = JSON.parse(valueOf(row.getCell(columns[4]))).items || [];
    } catch { /* Older rows are not idempotency records. */ }
    return {
      orderId: String(valueOf(row.getCell(columns[0]))),
      ownerName: valueOf(row.getCell(columns[1])),
      address: valueOf(row.getCell(columns[2])),
      phoneNo: String(valueOf(row.getCell(columns[3])) ?? ''),
      items: parsedItems,
      price: Number(valueOf(row.getCell(columns[5]))),
      quantity: Number(valueOf(row.getCell(columns[6]))),
      paymentStatus: String(valueOf(row.getCell(columns[7])) ?? ''),
      paymentMethod: String(valueOf(row.getCell(columns[8])) ?? ''),
      orderDate: valueOf(row.getCell(columns[9])) ?? null,
    };
  }
  return null;
}

function validateOrderInput(input) {
  const ownerName = typeof input?.ownerName === 'string' ? input.ownerName.trim() : '';
  const address = typeof input?.address === 'string' ? input.address.trim() : '';
  const phoneNo = typeof input?.phoneNo === 'string' ? input.phoneNo.trim() : '';
  const requestId = typeof input?.requestId === 'string' ? input.requestId.trim() : '';
  const paymentMethod = typeof input?.paymentMethod === 'string' ? input.paymentMethod.trim() : '';
  if (!ownerName || ownerName.length > 120) throw new ExcelDatabaseError('Enter a customer name (up to 120 characters).', 400, 'INVALID_ORDER');
  if (!address || address.length > 500) throw new ExcelDatabaseError('Enter an address (up to 500 characters).', 400, 'INVALID_ORDER');
  if (!/^\d{10}$/.test(phoneNo)) throw new ExcelDatabaseError('Enter a valid 10-digit phone number.', 400, 'INVALID_ORDER');
  if (!/^[A-Za-z0-9_-]{16,128}$/.test(requestId)) throw new ExcelDatabaseError('A valid order request ID is required. Please retry the order.', 400, 'INVALID_ORDER');
  if (!['Card', 'UPI', 'Cash'].includes(paymentMethod)) throw new ExcelDatabaseError('Choose Card, UPI, or Cash as the payment method.', 400, 'INVALID_ORDER');
  if (!Array.isArray(input.items) || input.items.length === 0 || input.items.length > 50) {
    throw new ExcelDatabaseError('Choose at least one product (up to 50 product lines).', 400, 'INVALID_ORDER');
  }
  const quantities = new Map();
  for (const item of input.items) {
    const productId = typeof item?.productId === 'string' ? item.productId.trim() : '';
    if (!productId || !Number.isSafeInteger(item?.quantity) || item.quantity < 1 || item.quantity > MAX_PRODUCT_QUANTITY) {
      throw new ExcelDatabaseError(`Each product quantity must be a whole number from 1 to ${MAX_PRODUCT_QUANTITY}.`, 400, 'INVALID_ORDER');
    }
    const combinedQuantity = (quantities.get(productId) || 0) + item.quantity;
    if (combinedQuantity > MAX_PRODUCT_QUANTITY) {
      throw new ExcelDatabaseError(`A product cannot exceed ${MAX_PRODUCT_QUANTITY} units per order, including repeated product rows.`, 400, 'INVALID_ORDER');
    }
    quantities.set(productId, combinedQuantity);
  }
  return { ownerName, address, phoneNo, requestId, paymentMethod, quantities };
}

function nextOrderId(sheet, orderIdColumn) {
  let highest = 0;
  for (let rowNumber = 2; rowNumber <= sheet.rowCount; rowNumber += 1) {
    const value = String(valueOf(sheet.getRow(rowNumber).getCell(orderIdColumn)) ?? '').trim();
    const match = /^ORD(\d+)$/.exec(value);
    if (match) highest = Math.max(highest, Number(match[1]));
  }
  return `ORD${String(highest + 1).padStart(4, '0')}`;
}

async function writeWorkbook(workbook) {
  const temporaryPath = `${workbookPath}.${process.pid}.${Date.now()}.tmp`;
  try {
    const buffer = await workbook.xlsx.writeBuffer();
    await writeFile(temporaryPath, buffer);
    await rename(temporaryPath, workbookPath);
  } catch (error) {
    try { await (await import('node:fs/promises')).unlink(temporaryPath); } catch { /* No temporary file to clean up. */ }
    if (['EBUSY', 'EPERM', 'EACCES'].includes(error.code)) {
      throw new ExcelDatabaseError('The workbook could not be saved. Close it in Excel and try again.', 503, 'WORKBOOK_BUSY');
    }
    throw new ExcelDatabaseError('The order could not be saved to the Excel workbook.', 503, 'WORKBOOK_WRITE_FAILED');
  }
}

function appendTableRow(sheet, table, values) {
  const model = table.model;
  const match = /^([A-Z]+)(\d+):([A-Z]+)(\d+)$/.exec(model.tableRef || '');
  if (!match) throw new ExcelDatabaseError('PlacedOrderTable has an invalid range.', 503, 'INVALID_WORKBOOK');
  const rows = [...(model.rows || [])];
  if (rows.length === 1 && rows[0].every((value) => value === null || value === undefined || value === '')) rows.pop();
  rows.push(values);
  const firstColumn = columnNumber(match[1]);
  const firstRow = Number(match[2]);
  const dataStart = firstRow + (model.headerRow ? 1 : 0);
  const destinationRow = dataStart + rows.length - 1;
  values.forEach((value, offset) => { sheet.getRow(destinationRow).getCell(firstColumn + offset).value = value; });
  const lastColumn = firstColumn + model.columns.length - 1;
  const lastColumnName = ((number) => {
    let name = '';
    while (number) {
      const remainder = (number - 1) % 26;
      name = String.fromCharCode(65 + remainder) + name;
      number = Math.floor((number - 1) / 26);
    }
    return name;
  })(lastColumn);
  const autoFilterEndRow = dataStart + rows.length - 1;
  const tableEndRow = autoFilterEndRow + (model.totalsRow ? 1 : 0);
  const tableRef = `${match[1]}${firstRow}:${lastColumnName}${tableEndRow}`;
  table.model = { ...model, ref: tableRef, tableRef, autoFilterRef: `${match[1]}${firstRow}:${lastColumnName}${autoFilterEndRow}`, rows };
  return destinationRow;
}

async function appendOrderLocked(input) {
  const workbook = await loadWorkbook();
  const sheet = workbook.getWorksheet('Placed_Order');
  const columns = orderColumns(sheet);
  const validated = validateOrderInput(input);
  const existing = getExistingRequest(sheet, validated.requestId, columns);
  if (existing) return existing;

  const products = productsFromWorkbook(workbook);
  const productMap = new Map(products.map((product) => [product.productId, product]));
  const items = [];
  for (const [productId, quantity] of validated.quantities) {
    const product = productMap.get(productId);
    if (!product) throw new ExcelDatabaseError(`Product ${productId} is not available in Product_Details.`, 400, 'UNKNOWN_PRODUCT');
    items.push({ productId, productName: product.productName, unitPrice: product.offerPrice, quantity });
  }
  const unroundedPrice = items.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);
  if (!Number.isFinite(unroundedPrice)) throw new ExcelDatabaseError('Order total is outside the supported range.', 400, 'INVALID_ORDER');
  const price = Math.round(unroundedPrice * 100) / 100;
  const quantity = items.reduce((sum, item) => sum + item.quantity, 0);
  const orderId = nextOrderId(sheet, columns[0]);
  const paymentStatus = validated.paymentMethod === 'Cash' ? 'Pay on Delivery' : 'Demo Only - Not Processed';
  const orderDate = new Date();
  const values = [
    orderId,
    validated.ownerName,
    validated.address,
    validated.phoneNo,
    items.map((item) => item.productName).join(', '),
    price,
    quantity,
    paymentStatus,
    validated.paymentMethod,
    orderDate,
  ];
  const table = sheet.getTable('PlacedOrderTable');
  const savedRowNumber = table ? appendTableRow(sheet, table, values) : sheet.addRow(values).number;
  sheet.getRow(savedRowNumber).getCell(columns[0]).note = `WebNova request ID: ${validated.requestId}`;
  await writeWorkbook(workbook);
  return { orderId, ownerName: validated.ownerName, address: validated.address, phoneNo: validated.phoneNo, items, price, quantity, paymentStatus, paymentMethod: validated.paymentMethod, orderDate };
}

export function appendOrder(input) {
  const result = writeQueue.then(() => appendOrderLocked(input));
  writeQueue = result.catch(() => {});
  return result;
}

export const excelDatabase = Object.freeze({ readProducts, readOrders, appendOrder });
