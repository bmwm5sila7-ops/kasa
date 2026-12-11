import type {
  CartItem,
  Category,
  Customer,
  Expense,
  NavSection,
  PaymentMethod,
  Product,
  Sale,
  SaleReturn,
  StoreBackupPayload,
  UserRole,
} from '../types/pos';

// Synced verbatim with firebase-blueprint.json constraints
export const BLUEPRINT_LIMITS = {
  ID_PATTERN: /^[a-zA-Z0-9_-]+$/,
  ID_MAX: 128,
  STORE_NAME_MIN: 2,
  STORE_NAME_MAX: 120,
  ADDRESS_MAX: 200,
  PHONE_MAX: 40,
  RECEIPT_FOOTER_MAX: 300,
  STAFF_NAME_MAX: 100,
  EMAIL_MAX: 160,
  CATEGORY_NAME_MAX: 80,
  CATEGORY_DESC_MAX: 240,
  PRODUCT_NAME_MAX: 140,
  SKU_MAX: 64,
  BARCODE_MAX: 64,
  IMAGE_URL_MAX: 500,
  SUPPLIER_MAX: 120,
  RECEIPT_NUMBER_MAX: 40,
  SALE_ITEMS_MAX: 50,
  NOTE_MAX: 300,
  REASON_MIN: 2,
  REASON_MAX: 240,
  EXPENSE_TITLE_MAX: 140,
  CUSTOMER_NAME_MAX: 120,
} as const;

export const ROLE_ALLOWED_SECTIONS: Record<UserRole, NavSection[]> = {
  admin: [
    'dashboard',
    'pos',
    'products',
    'categories',
    'inventory',
    'sales',
    'returns',
    'expenses',
    'customers',
    'reports',
    'staff',
    'settings',
  ],
  cashier: ['pos', 'products', 'sales', 'returns', 'customers'],
  warehouse: ['dashboard', 'products', 'categories', 'inventory', 'returns'],
};

export const ROLE_LABELS: Record<UserRole, string> = {
  admin: 'Admin',
  cashier: 'Kassir',
  warehouse: 'Omborchi',
};

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  cash: 'Naqd pul',
  card_recorded: 'Karta (terminal qayd etilgan)',
  transfer_recorded: 'Bank o‘tkazmasi (qayd etilgan)',
  mixed: 'Aralash (Naqd + Karta)',
};

export const EXPENSE_CATEGORY_LABELS: Record<Expense['category'], string> = {
  rent: 'Ijara',
  utilities: 'Kommunal to‘lovlar',
  salary: 'Ish haqi',
  logistics: 'Logistika va yetkazish',
  marketing: 'Marketing',
  other: 'Boshqa xarajat',
};

export function canAccessSection(role: UserRole, section: NavSection): boolean {
  return ROLE_ALLOWED_SECTIONS[role]?.includes(section) ?? false;
}

export function formatUZS(value: number): string {
  const safe = Number.isFinite(value) ? Math.round(value) : 0;
  return `${safe.toLocaleString('uz-UZ').replace(/,/g, ' ')} so'm`;
}

export function formatCompactNumber(value: number): string {
  const safe = Number.isFinite(value) ? Math.round(value) : 0;
  return safe.toLocaleString('uz-UZ').replace(/,/g, ' ');
}

export function formatDateTimeUz(iso: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('uz-UZ', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatDateUz(iso: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('uz-UZ', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
}

export function sanitizeId(input: string): string {
  return input
    .trim()
    .replace(/[^a-zA-Z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, BLUEPRINT_LIMITS.ID_MAX);
}

export function generateSafeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  const ts = Date.now().toString(36);
  return sanitizeId(`${prefix}_${ts}_${rand}`);
}

export function sanitizeText(value: string, maxLength: number): string {
  return value.trim().slice(0, maxLength);
}

export interface CartCalculation {
  subtotal: number;
  itemDiscounts: number;
  cartDiscount: number;
  totalDiscount: number;
  totalAmount: number;
  totalCost: number;
}

export function calculateCartTotals(
  items: CartItem[],
  cartDiscountType: 'percent' | 'fixed',
  cartDiscountValue: number
): CartCalculation {
  let subtotal = 0;
  let itemDiscounts = 0;
  let totalCost = 0;

  for (const item of items) {
    const qty = Math.max(0, Math.floor(item.quantity));
    const unitPrice = Math.max(0, item.unitPrice);
    const unitCost = Math.max(0, item.unitCost);
    const pct = Math.min(100, Math.max(0, item.discountPercent || 0));

    const rawLine = qty * unitPrice;
    const lineDisc = Math.round((rawLine * pct) / 100);
    subtotal += rawLine;
    itemDiscounts += lineDisc;
    totalCost += qty * unitCost;
  }

  const afterItemDisc = Math.max(0, subtotal - itemDiscounts);
  const safeVal = Number.isFinite(cartDiscountValue) ? Math.max(0, cartDiscountValue) : 0;
  const cartDiscount =
    cartDiscountType === 'percent'
      ? Math.round((afterItemDisc * Math.min(100, safeVal)) / 100)
      : Math.min(afterItemDisc, Math.round(safeVal));

  const totalDiscount = itemDiscounts + cartDiscount;
  const totalAmount = Math.max(0, subtotal - totalDiscount);

  return {
    subtotal,
    itemDiscounts,
    cartDiscount,
    totalDiscount,
    totalAmount,
    totalCost,
  };
}

export interface CheckoutValidationResult {
  valid: boolean;
  error?: string;
  changeAmount: number;
}

export function validateCheckout(
  items: CartItem[],
  products: Product[],
  paymentMethod: PaymentMethod,
  totalAmount: number,
  cashPaid: number,
  cardPaid: number
): CheckoutValidationResult {
  if (!items.length) {
    return { valid: false, error: 'Savatcha bo‘sh. Avval mahsulot qo‘shing.', changeAmount: 0 };
  }
  if (items.length > BLUEPRINT_LIMITS.SALE_ITEMS_MAX) {
    return {
      valid: false,
      error: `Bitta chekda ko‘pi bilan ${BLUEPRINT_LIMITS.SALE_ITEMS_MAX} ta pozitsiya bo‘lishi mumkin.`,
      changeAmount: 0,
    };
  }

  const productMap = new Map(products.map((p) => [p.id, p]));
  for (const item of items) {
    if (!Number.isInteger(item.quantity) || item.quantity <= 0) {
      return {
        valid: false,
        error: `"${item.name}" uchun miqdor musbat butun son bo‘lishi shart.`,
        changeAmount: 0,
      };
    }
    const product = productMap.get(item.productId);
    if (!product) {
      return {
        valid: false,
        error: `"${item.name}" ombor katalogida topilmadi.`,
        changeAmount: 0,
      };
    }
    if (product.stock < item.quantity) {
      return {
        valid: false,
        error: `"${product.name}" omborda yetarli emas. Mavjud qoldiq: ${product.stock} dona.`,
        changeAmount: 0,
      };
    }
  }

  if (paymentMethod === 'cash') {
    if (cashPaid < totalAmount) {
      return {
        valid: false,
        error: `Qabul qilingan naqd pul (${formatUZS(cashPaid)}) jami summadan (${formatUZS(totalAmount)}) kam.`,
        changeAmount: 0,
      };
    }
    return { valid: true, changeAmount: Math.max(0, cashPaid - totalAmount) };
  }

  if (paymentMethod === 'mixed') {
    if (cashPaid < 0 || cardPaid < 0 || cashPaid + cardPaid < totalAmount) {
      return {
        valid: false,
        error: 'Aralash to‘lovda naqd va karta summasi jami chek summasiga teng yoki undan katta bo‘lishi kerak.',
        changeAmount: 0,
      };
    }
    return { valid: true, changeAmount: Math.max(0, cashPaid + cardPaid - totalAmount) };
  }

  return { valid: true, changeAmount: 0 };
}

export interface ProductValidationInput {
  name: string;
  sku: string;
  categoryId: string;
  costPrice: number;
  salePrice: number;
  stock: number;
  minStock: number;
}

export function validateProductInput(
  input: ProductValidationInput,
  existingProducts: Product[],
  editingId?: string
): string | null {
  const name = input.name.trim();
  const sku = input.sku.trim();

  if (!name || name.length > BLUEPRINT_LIMITS.PRODUCT_NAME_MAX) {
    return `Mahsulot nomi 1–${BLUEPRINT_LIMITS.PRODUCT_NAME_MAX} belgi orasida bo‘lishi kerak.`;
  }
  if (!sku || sku.length > BLUEPRINT_LIMITS.SKU_MAX || !BLUEPRINT_LIMITS.ID_PATTERN.test(sku)) {
    return 'SKU faqat lotin harflari, raqam, tire (-) va pastki chiziq (_) dan iborat bo‘lishi kerak.';
  }
  const duplicateSku = existingProducts.find(
    (p) => p.sku.toLowerCase() === sku.toLowerCase() && p.id !== editingId
  );
  if (duplicateSku) {
    return `SKU "${sku}" allaqachon "${duplicateSku.name}" mahsulotida mavjud.`;
  }
  if (!input.categoryId) {
    return 'Kategoriyani tanlang.';
  }
  if (!Number.isFinite(input.costPrice) || input.costPrice < 0) {
    return 'Xarid narxi 0 dan kichik bo‘lishi mumkin emas.';
  }
  if (!Number.isFinite(input.salePrice) || input.salePrice < 0) {
    return 'Sotuv narxi 0 dan kichik bo‘lishi mumkin emas.';
  }
  if (!Number.isFinite(input.stock) || input.stock < 0) {
    return 'Ombordagi miqdor manfiy bo‘lishi mumkin emas.';
  }
  if (!Number.isFinite(input.minStock) || input.minStock < 0) {
    return 'Minimal qoldiq manfiy bo‘lishi mumkin emas.';
  }
  return null;
}

export type ReportPeriod = 'today' | 'week' | 'month' | 'all';

export interface FinancialSummary {
  grossSales: number;
  returnsTotal: number;
  netSales: number;
  netCogs: number;
  expensesTotal: number;
  grossProfit: number;
  estimatedNetProfit: number;
  salesCount: number;
  returnsCount: number;
  averageTicket: number;
  inventoryCostValue: number;
  inventoryRetailValue: number;
  lowStockCount: number;
  outOfStockCount: number;
}

export function isWithinPeriod(isoDate: string, period: ReportPeriod, now = new Date()): boolean {
  if (period === 'all') return true;
  const target = new Date(isoDate);
  if (Number.isNaN(target.getTime())) return false;

  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  if (period === 'today') {
    return target >= startOfToday;
  }
  if (period === 'week') {
    const startOfWeek = new Date(startOfToday);
    startOfWeek.setDate(startOfToday.getDate() - 6);
    return target >= startOfWeek;
  }
  if (period === 'month') {
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    return target >= startOfMonth;
  }
  return true;
}

export function calculateFinancialSummary(
  sales: Sale[],
  returns: SaleReturn[],
  expenses: Expense[],
  products: Product[],
  period: ReportPeriod,
  now = new Date()
): FinancialSummary {
  const activeSales = sales.filter(
    (s) => s.status !== 'voided' && isWithinPeriod(s.createdAt, period, now)
  );
  const periodReturns = returns.filter((r) => isWithinPeriod(r.createdAt, period, now));
  const periodExpenses = expenses.filter((e) =>
    isWithinPeriod(e.expenseDate || e.createdAt, period, now)
  );

  const grossSales = activeSales.reduce((acc, s) => acc + s.totalAmount, 0);
  const grossCogs = activeSales.reduce((acc, s) => acc + s.totalCost, 0);
  const returnsTotal = periodReturns.reduce((acc, r) => acc + r.refundAmount, 0);
  const returnsCost = periodReturns.reduce((acc, r) => acc + r.refundCost, 0);
  const expensesTotal = periodExpenses.reduce((acc, e) => acc + e.amount, 0);

  const netSales = Math.max(0, grossSales - returnsTotal);
  const netCogs = Math.max(0, grossCogs - returnsCost);
  const grossProfit = netSales - netCogs;
  const estimatedNetProfit = grossProfit - expensesTotal;

  const inventoryCostValue = products.reduce((acc, p) => acc + p.costPrice * p.stock, 0);
  const inventoryRetailValue = products.reduce((acc, p) => acc + p.salePrice * p.stock, 0);
  const lowStockCount = products.filter((p) => p.stock > 0 && p.stock <= p.minStock).length;
  const outOfStockCount = products.filter((p) => p.stock <= 0).length;

  return {
    grossSales,
    returnsTotal,
    netSales,
    netCogs,
    expensesTotal,
    grossProfit,
    estimatedNetProfit,
    salesCount: activeSales.length,
    returnsCount: periodReturns.length,
    averageTicket: activeSales.length > 0 ? Math.round(netSales / activeSales.length) : 0,
    inventoryCostValue,
    inventoryRetailValue,
    lowStockCount,
    outOfStockCount,
  };
}

export function validateBackupPayload(raw: unknown): {
  valid: boolean;
  error?: string;
  data?: StoreBackupPayload;
} {
  if (!raw || typeof raw !== 'object') {
    return { valid: false, error: 'Zaxira fayli noto‘g‘ri JSON formatida.' };
  }
  const obj = raw as Partial<StoreBackupPayload>;
  if (obj.version !== 1) {
    return { valid: false, error: 'Zaxira fayli versiyasi qo‘llab-quvvatlanmaydi.' };
  }
  if (!obj.store || typeof obj.store.name !== 'string') {
    return { valid: false, error: 'Zaxira faylida do‘kon ma’lumotlari topilmadi.' };
  }
  const requiredArrays: Array<keyof StoreBackupPayload> = [
    'categories',
    'products',
    'sales',
    'returns',
    'expenses',
    'customers',
    'stockMovements',
  ];
  for (const key of requiredArrays) {
    if (!Array.isArray(obj[key])) {
      return { valid: false, error: `Zaxira faylida "${key}" ro‘yxati buzilgan.` };
    }
  }
  return { valid: true, data: obj as StoreBackupPayload };
}

export function buildSafeCategory(input: Partial<Category>): Category {
  const now = new Date().toISOString();
  return {
    id: sanitizeId(input.id || generateSafeId('cat')),
    name: sanitizeText(input.name || 'Kategoriya', BLUEPRINT_LIMITS.CATEGORY_NAME_MAX),
    description: sanitizeText(input.description || '', BLUEPRINT_LIMITS.CATEGORY_DESC_MAX),
    accentColor: sanitizeText(input.accentColor || '#0EA5E9', 24),
    createdAt: input.createdAt || now,
    updatedAt: now,
  };
}

export function buildSafeCustomer(input: Partial<Customer>): Customer {
  const now = new Date().toISOString();
  return {
    id: sanitizeId(input.id || generateSafeId('cust')),
    name: sanitizeText(input.name || 'Mijoz', BLUEPRINT_LIMITS.CUSTOMER_NAME_MAX),
    phone: sanitizeText(input.phone || '', BLUEPRINT_LIMITS.PHONE_MAX),
    note: sanitizeText(input.note || '', BLUEPRINT_LIMITS.CATEGORY_DESC_MAX),
    totalSpent: Math.max(0, Number(input.totalSpent) || 0),
    purchasesCount: Math.max(0, Number(input.purchasesCount) || 0),
    createdAt: input.createdAt || now,
    updatedAt: now,
  };
}
