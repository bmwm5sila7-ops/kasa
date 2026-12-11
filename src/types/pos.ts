export type UserRole = 'admin' | 'cashier' | 'warehouse';

export type NavSection =
  | 'dashboard'
  | 'pos'
  | 'products'
  | 'categories'
  | 'inventory'
  | 'sales'
  | 'returns'
  | 'expenses'
  | 'customers'
  | 'reports'
  | 'staff'
  | 'settings';

export type PaymentMethod = 'cash' | 'card_recorded' | 'transfer_recorded' | 'mixed';
export type RefundMethod = 'cash' | 'card_recorded' | 'transfer_recorded';
export type SaleStatus = 'completed' | 'partially_returned' | 'returned' | 'voided';
export type ExpenseCategory = 'rent' | 'utilities' | 'salary' | 'logistics' | 'marketing' | 'other';
export type StockMovementType = 'restock' | 'adjustment' | 'sale' | 'return';

export interface StoreSettings {
  id: string;
  name: string;
  address: string;
  phone: string;
  receiptFooter: string;
  currency: 'UZS';
  ownerId: string;
  createdAt: string;
  updatedAt: string;
}

export interface StaffMember {
  uid: string;
  email: string;
  displayName: string;
  role: UserRole;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface StaffInvite {
  id: string;
  email: string;
  displayName?: string;
  role: UserRole;
  invitedBy: string;
  createdAt: string;
}

export interface Category {
  id: string;
  name: string;
  description: string;
  accentColor: string;
  createdAt: string;
  updatedAt: string;
}

export interface Product {
  id: string;
  name: string;
  sku: string;
  barcode: string;
  categoryId: string;
  categoryName: string;
  costPrice: number;
  salePrice: number;
  stock: number;
  minStock: number;
  imageUrl: string;
  supplier: string;
  createdAt: string;
  updatedAt: string;
}

export interface CartItem {
  productId: string;
  name: string;
  sku: string;
  unitCost: number;
  unitPrice: number;
  quantity: number;
  maxStock: number;
  discountPercent: number;
}

export interface SaleItem {
  productId: string;
  name: string;
  sku: string;
  quantity: number;
  returnedQuantity: number;
  unitPrice: number;
  unitCost: number;
  discountPercent: number;
  lineTotal: number;
}

export interface Sale {
  id: string;
  receiptNumber: string;
  cashierId: string;
  cashierName: string;
  customerId?: string;
  customerName?: string;
  items: SaleItem[];
  subtotal: number;
  discountAmount: number;
  totalAmount: number;
  totalCost: number;
  paymentMethod: PaymentMethod;
  cashPaid: number;
  cardPaid: number;
  changeAmount: number;
  returnedAmount: number;
  status: SaleStatus;
  note?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ReturnItem {
  productId: string;
  name: string;
  sku: string;
  quantity: number;
  unitPrice: number;
  unitCost: number;
  lineRefund: number;
}

export interface SaleReturn {
  id: string;
  saleId: string;
  receiptNumber: string;
  items: ReturnItem[];
  refundAmount: number;
  refundCost: number;
  refundMethod: RefundMethod;
  reason: string;
  processedBy: string;
  processedByName: string;
  createdAt: string;
}

export interface Expense {
  id: string;
  title: string;
  category: ExpenseCategory;
  amount: number;
  expenseDate: string;
  note?: string;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface Customer {
  id: string;
  name: string;
  phone: string;
  note?: string;
  totalSpent: number;
  purchasesCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface StockMovement {
  id: string;
  productId: string;
  productName: string;
  type: StockMovementType;
  quantityDelta: number;
  previousStock: number;
  newStock: number;
  reason?: string;
  actorId: string;
  actorName: string;
  createdAt: string;
}

export interface AuditLog {
  id: string;
  action: string;
  entityType: string;
  entityId: string;
  summary: string;
  actorId: string;
  actorName: string;
  actorRole: UserRole;
  createdAt: string;
}

export interface StoreBackupPayload {
  version: 1;
  exportedAt: string;
  store: StoreSettings;
  categories: Category[];
  products: Product[];
  sales: Sale[];
  returns: SaleReturn[];
  expenses: Expense[];
  customers: Customer[];
  stockMovements: StockMovement[];
}

export type AuthMode = 'firebase' | 'demo';

export interface ActiveSession {
  mode: AuthMode;
  storeId: string;
  uid: string;
  email: string;
  displayName: string;
  role: UserRole;
}
