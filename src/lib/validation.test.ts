import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  calculateCartTotals,
  calculateFinancialSummary,
  canAccessSection,
  formatUZS,
  validateBackupPayload,
  validateCheckout,
  validateProductInput,
} from './validation';
import type { CartItem, Expense, Product, Sale, SaleReturn } from '../types/pos';

const sampleProducts: Product[] = [
  {
    id: 'p1',
    name: 'Espresso Qahva',
    sku: 'COF-01',
    barcode: '478001',
    categoryId: 'cat1',
    categoryName: 'Qahva',
    costPrice: 50000,
    salePrice: 80000,
    stock: 5,
    minStock: 2,
    imageUrl: '',
    supplier: 'Roasters',
    createdAt: '2026-12-01T10:00:00.000Z',
    updatedAt: '2026-12-01T10:00:00.000Z',
  },
  {
    id: 'p2',
    name: 'Termos',
    sku: 'TRM-02',
    barcode: '478002',
    categoryId: 'cat2',
    categoryName: 'Uy',
    costPrice: 100000,
    salePrice: 150000,
    stock: 0,
    minStock: 3,
    imageUrl: '',
    supplier: 'UzHouse',
    createdAt: '2026-12-01T10:00:00.000Z',
    updatedAt: '2026-12-01T10:00:00.000Z',
  },
];

describe('Smart Kassir POS & Financial Logic', () => {
  it('formats UZS currency with clean spacing', () => {
    expect(formatUZS(125000)).toContain('125');
    expect(formatUZS(125000)).toContain("so'm");
  });

  it('calculates cart subtotal, item discount, cart discount, and cost accurately', () => {
    const cart: CartItem[] = [
      {
        productId: 'p1',
        name: 'Espresso Qahva',
        sku: 'COF-01',
        unitCost: 50000,
        unitPrice: 80000,
        quantity: 2,
        maxStock: 5,
        discountPercent: 10, // 160000 - 16000 = 144000
      },
    ];
    const calc = calculateCartTotals(cart, 'fixed', 4000);
    expect(calc.subtotal).toBe(160000);
    expect(calc.itemDiscounts).toBe(16000);
    expect(calc.cartDiscount).toBe(4000);
    expect(calc.totalAmount).toBe(140000);
    expect(calc.totalCost).toBe(100000);
  });

  it('blocks checkout when requested quantity exceeds available inventory stock', () => {
    const cart: CartItem[] = [
      {
        productId: 'p1',
        name: 'Espresso Qahva',
        sku: 'COF-01',
        unitCost: 50000,
        unitPrice: 80000,
        quantity: 6, // stock is 5
        maxStock: 5,
        discountPercent: 0,
      },
    ];
    const result = validateCheckout(cart, sampleProducts, 'cash', 480000, 500000, 0);
    expect(result.valid).toBe(false);
    expect(result.error).toContain('yetarli emas');
  });

  it('blocks checkout when cash tendered is less than total amount', () => {
    const cart: CartItem[] = [
      {
        productId: 'p1',
        name: 'Espresso Qahva',
        sku: 'COF-01',
        unitCost: 50000,
        unitPrice: 80000,
        quantity: 2,
        maxStock: 5,
        discountPercent: 0,
      },
    ];
    const result = validateCheckout(cart, sampleProducts, 'cash', 160000, 100000, 0);
    expect(result.valid).toBe(false);
  });

  it('computes change amount accurately for cash payment', () => {
    const cart: CartItem[] = [
      {
        productId: 'p1',
        name: 'Espresso Qahva',
        sku: 'COF-01',
        unitCost: 50000,
        unitPrice: 80000,
        quantity: 2,
        maxStock: 5,
        discountPercent: 0,
      },
    ];
    const result = validateCheckout(cart, sampleProducts, 'cash', 160000, 200000, 0);
    expect(result.valid).toBe(true);
    expect(result.changeAmount).toBe(40000);
  });

  it('validates product SKU uniqueness and non-negative numeric values', () => {
    const dupErr = validateProductInput(
      {
        name: 'Test',
        sku: 'COF-01',
        categoryId: 'cat1',
        costPrice: 1000,
        salePrice: 2000,
        stock: 5,
        minStock: 1,
      },
      sampleProducts
    );
    expect(dupErr).toContain('allaqachon');

    const negErr = validateProductInput(
      {
        name: 'Test',
        sku: 'NEW-99',
        categoryId: 'cat1',
        costPrice: -100,
        salePrice: 2000,
        stock: 5,
        minStock: 1,
      },
      sampleProducts
    );
    expect(negErr).toContain('kichik');
  });

  it('calculates net sales, COGS, expenses, and estimated net profit excluding taxes', () => {
    const now = new Date('2026-12-11T12:00:00.000Z');
    const sales: Sale[] = [
      {
        id: 's1',
        receiptNumber: 'SK-1',
        cashierId: 'u1',
        cashierName: 'Kassir',
        items: [],
        subtotal: 500000,
        discountAmount: 0,
        totalAmount: 500000,
        totalCost: 300000,
        paymentMethod: 'cash',
        cashPaid: 500000,
        cardPaid: 0,
        changeAmount: 0,
        returnedAmount: 100000,
        status: 'partially_returned',
        createdAt: '2026-12-11T09:00:00.000Z',
        updatedAt: '2026-12-11T09:00:00.000Z',
      },
    ];
    const returns: SaleReturn[] = [
      {
        id: 'r1',
        saleId: 's1',
        receiptNumber: 'SK-1',
        items: [],
        refundAmount: 100000,
        refundCost: 60000,
        refundMethod: 'cash',
        reason: 'Buzilgan',
        processedBy: 'u1',
        processedByName: 'Kassir',
        createdAt: '2026-12-11T10:00:00.000Z',
      },
    ];
    const expenses: Expense[] = [
      {
        id: 'e1',
        title: 'Ijara',
        category: 'rent',
        amount: 50000,
        expenseDate: '2026-12-11',
        createdBy: 'u1',
        createdAt: '2026-12-11T08:00:00.000Z',
        updatedAt: '2026-12-11T08:00:00.000Z',
      },
    ];

    const summary = calculateFinancialSummary(sales, returns, expenses, sampleProducts, 'today', now);
    expect(summary.netSales).toBe(400000);
    expect(summary.netCogs).toBe(240000);
    expect(summary.grossProfit).toBe(160000);
    expect(summary.expensesTotal).toBe(50000);
    expect(summary.estimatedNetProfit).toBe(110000);
    expect(summary.inventoryCostValue).toBe(250000);
    expect(summary.outOfStockCount).toBe(1);
  });

  it('enforces RBAC navigation matrix for admin, cashier, and warehouse roles', () => {
    expect(canAccessSection('admin', 'staff')).toBe(true);
    expect(canAccessSection('cashier', 'pos')).toBe(true);
    expect(canAccessSection('cashier', 'expenses')).toBe(false);
    expect(canAccessSection('cashier', 'staff')).toBe(false);
    expect(canAccessSection('warehouse', 'inventory')).toBe(true);
    expect(canAccessSection('warehouse', 'pos')).toBe(false);
  });

  it('rejects malformed backup payloads', () => {
    expect(validateBackupPayload(null).valid).toBe(false);
    expect(validateBackupPayload({ version: 2 }).valid).toBe(false);
    expect(
      validateBackupPayload({
        version: 1,
        store: { name: 'Test' },
        categories: [],
        products: [],
        sales: [],
        returns: [],
        expenses: [],
        customers: [],
        stockMovements: [],
      }).valid
    ).toBe(true);
  });
});

describe('Firestore Security Rules Structural Audit', () => {
  it('enforces rules_version = 2, catch-all deny, email_verified, and matches all blueprint collections', () => {
    const rulesPath = path.resolve(process.cwd(), 'firestore.rules');
    const rules = fs.readFileSync(rulesPath, 'utf8');

    expect(rules).toContain("rules_version = '2';");
    expect(rules).toContain('match /{document=**} {\n      allow read, write: if false;\n    }');
    expect(rules).toContain('request.auth.token.email_verified == true');
    expect(rules).not.toMatch(/allow\s+(read|list|write)\s*:\s*if\s+isSignedIn\(\)\s*;/);

    const requiredMatches = [
      'match /stores/{storeId}',
      'match /staff/{uid}',
      'match /invites/{inviteEmail}',
      'match /categories/{categoryId}',
      'match /products/{productId}',
      'match /sales/{saleId}',
      'match /returns/{returnId}',
      'match /expenses/{expenseId}',
      'match /customers/{customerId}',
      'match /stockMovements/{movementId}',
      'match /auditLogs/{logId}',
    ];
    for (const block of requiredMatches) {
      expect(rules).toContain(block);
    }
  });
});
