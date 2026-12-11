import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import {
  INITIAL_AUDIT_LOGS,
  INITIAL_CATEGORIES,
  INITIAL_CUSTOMERS,
  INITIAL_EXPENSES,
  INITIAL_PRODUCTS,
  INITIAL_RETURNS,
  INITIAL_SALES,
  INITIAL_STAFF,
  INITIAL_STOCK_MOVEMENTS,
  DEFAULT_STORE_SETTINGS,
} from '../data/seedData';
import {
  auth,
  BOOTSTRAP_ADMIN_EMAIL,
  db,
  DEFAULT_STORE_ID,
  googleProvider,
  handleFirestoreError,
  OperationType,
} from '../lib/firebase';
import {
  BLUEPRINT_LIMITS,
  generateSafeId,
  sanitizeId,
  sanitizeText,
  validateBackupPayload,
  validateCheckout,
} from '../lib/validation';
import type {
  ActiveSession,
  AuditLog,
  CartItem,
  Category,
  Customer,
  Expense,
  PaymentMethod,
  Product,
  RefundMethod,
  Sale,
  SaleReturn,
  StaffInvite,
  StaffMember,
  StockMovement,
  StockMovementType,
  StoreBackupPayload,
  StoreSettings,
  UserRole,
} from '../types/pos';

const DEMO_STORAGE_KEY = 'smart_kassir_demo_v1';
const DEMO_ROLE_KEY = 'smart_kassir_demo_role_v1';

interface DemoDatabaseState {
  store: StoreSettings;
  categories: Category[];
  products: Product[];
  sales: Sale[];
  returns: SaleReturn[];
  expenses: Expense[];
  customers: Customer[];
  staff: StaffMember[];
  invites: StaffInvite[];
  stockMovements: StockMovement[];
  auditLogs: AuditLog[];
}

function getDefaultDemoState(): DemoDatabaseState {
  return {
    store: DEFAULT_STORE_SETTINGS,
    categories: INITIAL_CATEGORIES,
    products: INITIAL_PRODUCTS,
    sales: INITIAL_SALES,
    returns: INITIAL_RETURNS,
    expenses: INITIAL_EXPENSES,
    customers: INITIAL_CUSTOMERS,
    staff: INITIAL_STAFF,
    invites: [],
    stockMovements: INITIAL_STOCK_MOVEMENTS,
    auditLogs: INITIAL_AUDIT_LOGS,
  };
}

function loadDemoState(): DemoDatabaseState {
  try {
    const raw = localStorage.getItem(DEMO_STORAGE_KEY);
    if (!raw) {
      const initial = getDefaultDemoState();
      localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(initial));
      return initial;
    }
    const parsed = JSON.parse(raw) as Partial<DemoDatabaseState>;
    return {
      store: parsed.store || DEFAULT_STORE_SETTINGS,
      categories: Array.isArray(parsed.categories) ? parsed.categories : INITIAL_CATEGORIES,
      products: Array.isArray(parsed.products) ? parsed.products : INITIAL_PRODUCTS,
      sales: Array.isArray(parsed.sales) ? parsed.sales : INITIAL_SALES,
      returns: Array.isArray(parsed.returns) ? parsed.returns : [],
      expenses: Array.isArray(parsed.expenses) ? parsed.expenses : INITIAL_EXPENSES,
      customers: Array.isArray(parsed.customers) ? parsed.customers : INITIAL_CUSTOMERS,
      staff: Array.isArray(parsed.staff) ? parsed.staff : INITIAL_STAFF,
      invites: Array.isArray(parsed.invites) ? parsed.invites : [],
      stockMovements: Array.isArray(parsed.stockMovements) ? parsed.stockMovements : [],
      auditLogs: Array.isArray(parsed.auditLogs) ? parsed.auditLogs : [],
    };
  } catch {
    return getDefaultDemoState();
  }
}

function tsToIso(val: unknown): string {
  if (val instanceof Timestamp) {
    return val.toDate().toISOString();
  }
  if (typeof val === 'string') return val;
  if (val && typeof val === 'object' && 'toDate' in val && typeof (val as { toDate: () => Date }).toDate === 'function') {
    return (val as { toDate: () => Date }).toDate().toISOString();
  }
  return new Date().toISOString();
}

export interface StoreContextValue {
  authReady: boolean;
  firebaseUser: User | null;
  session: ActiveSession | null;
  pendingApproval: { email: string; displayName: string; uid: string } | null;
  store: StoreSettings;
  categories: Category[];
  products: Product[];
  sales: Sale[];
  returns: SaleReturn[];
  expenses: Expense[];
  customers: Customer[];
  staff: StaffMember[];
  invites: StaffInvite[];
  stockMovements: StockMovement[];
  auditLogs: AuditLog[];
  loadingData: boolean;
  authError: string | null;

  // Auth & Mode Actions
  signInWithGoogle: () => Promise<void>;
  enterDemoMode: (role?: UserRole) => void;
  switchDemoRole: (role: UserRole) => void;
  createPersonalCloudStore: (storeName: string, seedSample: boolean) => Promise<void>;
  logout: () => Promise<void>;

  // Store & Backup Actions
  updateStoreSettings: (data: Partial<Pick<StoreSettings, 'name' | 'address' | 'phone' | 'receiptFooter'>>) => Promise<void>;
  seedCloudSampleCatalog: () => Promise<void>;
  exportBackupJson: () => StoreBackupPayload;
  restoreBackupJson: (raw: unknown) => Promise<void>;
  resetDemoData: () => void;

  // Category CRUD
  saveCategory: (cat: { id?: string; name: string; description: string; accentColor: string }) => Promise<void>;
  deleteCategory: (categoryId: string) => Promise<void>;

  // Product & Inventory CRUD
  saveProduct: (prod: Omit<Product, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }) => Promise<void>;
  deleteProduct: (productId: string) => Promise<void>;
  adjustProductStock: (input: {
    productId: string;
    newStock: number;
    type: Extract<StockMovementType, 'restock' | 'adjustment'>;
    reason: string;
  }) => Promise<void>;

  // POS Sale & Return Actions
  completeSale: (input: {
    idempotencyKey: string;
    items: CartItem[];
    cartDiscountType: 'percent' | 'fixed';
    cartDiscountValue: number;
    subtotal: number;
    discountAmount: number;
    totalAmount: number;
    totalCost: number;
    paymentMethod: PaymentMethod;
    cashPaid: number;
    cardPaid: number;
    changeAmount: number;
    customerId?: string;
    customerName?: string;
    note?: string;
  }) => Promise<Sale>;

  processSaleReturn: (input: {
    saleId: string;
    items: Array<{ productId: string; quantity: number }>;
    refundMethod: RefundMethod;
    reason: string;
  }) => Promise<SaleReturn>;

  // Expenses & Customers
  saveExpense: (exp: {
    id?: string;
    title: string;
    category: Expense['category'];
    amount: number;
    expenseDate: string;
    note?: string;
  }) => Promise<void>;
  deleteExpense: (expenseId: string) => Promise<void>;
  saveCustomer: (cust: { id?: string; name: string; phone: string; note?: string }) => Promise<void>;
  deleteCustomer: (customerId: string) => Promise<void>;

  // Staff & Invites
  inviteStaffByEmail: (input: { email: string; displayName: string; role: UserRole }) => Promise<void>;
  updateStaffRoleOrStatus: (input: { uid: string; role: UserRole; active: boolean }) => Promise<void>;
  removeStaffInvite: (email: string) => Promise<void>;
}

const StoreContext = createContext<StoreContextValue | null>(null);

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [session, setSession] = useState<ActiveSession | null>(null);
  const [pendingApproval, setPendingApproval] = useState<{
    email: string;
    displayName: string;
    uid: string;
  } | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [loadingData, setLoadingData] = useState(false);

  const [store, setStore] = useState<StoreSettings>(DEFAULT_STORE_SETTINGS);
  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [sales, setSales] = useState<Sale[]>([]);
  const [returns, setReturns] = useState<SaleReturn[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [staff, setStaff] = useState<StaffMember[]>([]);
  const [invites, setInvites] = useState<StaffInvite[]>([]);
  const [stockMovements, setStockMovements] = useState<StockMovement[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);

  const syncFromDemoState = useCallback((demo: DemoDatabaseState) => {
    setStore(demo.store);
    setCategories(demo.categories);
    setProducts(demo.products);
    setSales(demo.sales);
    setReturns(demo.returns);
    setExpenses(demo.expenses);
    setCustomers(demo.customers);
    setStaff(demo.staff);
    setInvites(demo.invites);
    setStockMovements(demo.stockMovements);
    setAuditLogs(demo.auditLogs);
  }, []);

  const persistDemoMutation = useCallback(
    (updater: (prev: DemoDatabaseState) => DemoDatabaseState) => {
      const current = loadDemoState();
      const next = updater(current);
      localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(next));
      syncFromDemoState(next);
    },
    [syncFromDemoState]
  );

  const writeAuditLogCloud = useCallback(
    async (
      activeSess: ActiveSession,
      action: string,
      entityType: string,
      entityId: string,
      summary: string
    ) => {
      const logId = generateSafeId('log');
      const logPath = `stores/${activeSess.storeId}/auditLogs`;
      try {
        await setDoc(doc(db, logPath, logId), {
          action: sanitizeText(action, 80),
          entityType: sanitizeText(entityType, 60),
          entityId: sanitizeText(entityId, 128),
          summary: sanitizeText(summary, 300),
          actorId: activeSess.uid,
          actorName: sanitizeText(activeSess.displayName, 100),
          actorRole: activeSess.role,
          createdAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `${logPath}/${logId}`);
      }
    },
    []
  );

  const resolveCloudUserSession = useCallback(async (user: User) => {
    setLoadingData(true);
    setAuthError(null);
    setPendingApproval(null);
    const email = (user.email || '').toLowerCase();
    const displayName = sanitizeText(user.displayName || email.split('@')[0] || 'Foydalanuvchi', 100);

    try {
      // 1. Check main-store staff membership or bootstrap admin
      const mainStoreRef = doc(db, 'stores', DEFAULT_STORE_ID);
      const mainStaffRef = doc(db, `stores/${DEFAULT_STORE_ID}/staff`, user.uid);

      if (email === BOOTSTRAP_ADMIN_EMAIL.toLowerCase()) {
        const mainStoreSnap = await getDoc(mainStoreRef);
        if (!mainStoreSnap.exists()) {
          await setDoc(mainStoreRef, {
            name: 'Smart Kassir Market',
            address: 'Toshkent sh., Amir Temur ko‘chasi 42-uy',
            phone: '+998 90 123 45 67',
            receiptFooter: 'Xaridingiz uchun rahmat!',
            currency: 'UZS',
            ownerId: user.uid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
        const staffSnap = await getDoc(mainStaffRef);
        if (!staffSnap.exists()) {
          await setDoc(mainStaffRef, {
            uid: user.uid,
            email,
            displayName,
            role: 'admin',
            active: true,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
        setSession({
          mode: 'firebase',
          storeId: DEFAULT_STORE_ID,
          uid: user.uid,
          email,
          displayName,
          role: 'admin',
        });
        return;
      }

      // 2. Check existing staff record in main-store
      try {
        const staffSnap = await getDoc(mainStaffRef);
        if (staffSnap.exists()) {
          const data = staffSnap.data() as StaffMember;
          if (!data.active) {
            setAuthError('Sizning hisobingiz administrator tomonidan vaqtincha bloklangan.');
            setSession(null);
            return;
          }
          setSession({
            mode: 'firebase',
            storeId: DEFAULT_STORE_ID,
            uid: user.uid,
            email,
            displayName: data.displayName || displayName,
            role: data.role,
          });
          return;
        }
      } catch {
        // Not a member of main-store yet; check invite or personal store
      }

      // 3. Check invite on main-store
      if (email) {
        try {
          const inviteSnap = await getDoc(doc(db, `stores/${DEFAULT_STORE_ID}/invites`, email));
          if (inviteSnap.exists()) {
            const invite = inviteSnap.data() as StaffInvite;
            await setDoc(mainStaffRef, {
              uid: user.uid,
              email,
              displayName,
              role: invite.role,
              active: true,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
            setSession({
              mode: 'firebase',
              storeId: DEFAULT_STORE_ID,
              uid: user.uid,
              email,
              displayName,
              role: invite.role,
            });
            return;
          }
        } catch {
          // No invite on main-store
        }
      }

      // 4. Check user's personal store
      const personalStoreId = sanitizeId(`store_${user.uid}`);
      try {
        const personalStoreSnap = await getDoc(doc(db, 'stores', personalStoreId));
        if (personalStoreSnap.exists()) {
          const personalStaffSnap = await getDoc(doc(db, `stores/${personalStoreId}/staff`, user.uid));
          if (!personalStaffSnap.exists()) {
            await setDoc(doc(db, `stores/${personalStoreId}/staff`, user.uid), {
              uid: user.uid,
              email,
              displayName,
              role: 'admin',
              active: true,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          }
          setSession({
            mode: 'firebase',
            storeId: personalStoreId,
            uid: user.uid,
            email,
            displayName,
            role: 'admin',
          });
          return;
        }
      } catch {
        // No personal store yet
      }

      // 5. User is authenticated via Google, awaiting admin invite or creating personal store
      setPendingApproval({ email, displayName, uid: user.uid });
      setSession(null);
    } catch (err) {
      setAuthError(
        err instanceof Error ? err.message : 'Tizimga kirishda kutilmagan xatolik yuz berdi.'
      );
    } finally {
      setLoadingData(false);
    }
  }, []);

  // Auth listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);
      setAuthReady(true);
      if (user) {
        void resolveCloudUserSession(user);
      } else {
        setPendingApproval(null);
        // Keep demo mode if user explicitly entered demo mode, otherwise stay at login
        setSession((prev) => (prev?.mode === 'demo' ? prev : null));
      }
    });
    return unsub;
  }, [resolveCloudUserSession]);

  // Firestore real-time listeners when authenticated in cloud mode
  useEffect(() => {
    if (!authReady || !session || session.mode !== 'firebase') return;

    const sid = session.storeId;
    const unsubs: Array<() => void> = [];

    // Store doc
    unsubs.push(
      onSnapshot(
        doc(db, 'stores', sid),
        (snap) => {
          if (snap.exists()) {
            const d = snap.data();
            setStore({
              id: snap.id,
              name: d.name || 'Smart Kassir',
              address: d.address || '',
              phone: d.phone || '',
              receiptFooter: d.receiptFooter || '',
              currency: 'UZS',
              ownerId: d.ownerId || '',
              createdAt: tsToIso(d.createdAt),
              updatedAt: tsToIso(d.updatedAt),
            });
          }
        },
        (err) => handleFirestoreError(err, OperationType.GET, `stores/${sid}`)
      )
    );

    // Categories
    unsubs.push(
      onSnapshot(
        query(collection(db, `stores/${sid}/categories`), orderBy('name', 'asc'), limit(100)),
        (snap) => {
          setCategories(
            snap.docs.map((d) => {
              const data = d.data();
              return {
                id: d.id,
                name: data.name,
                description: data.description || '',
                accentColor: data.accentColor || '#0EA5E9',
                createdAt: tsToIso(data.createdAt),
                updatedAt: tsToIso(data.updatedAt),
              };
            })
          );
        },
        (err) => handleFirestoreError(err, OperationType.LIST, `stores/${sid}/categories`)
      )
    );

    // Products
    unsubs.push(
      onSnapshot(
        query(collection(db, `stores/${sid}/products`), orderBy('createdAt', 'desc'), limit(250)),
        (snap) => {
          setProducts(
            snap.docs.map((d) => {
              const data = d.data();
              return {
                id: d.id,
                name: data.name,
                sku: data.sku,
                barcode: data.barcode || '',
                categoryId: data.categoryId,
                categoryName: data.categoryName,
                costPrice: Number(data.costPrice) || 0,
                salePrice: Number(data.salePrice) || 0,
                stock: Number(data.stock) || 0,
                minStock: Number(data.minStock) || 0,
                imageUrl: data.imageUrl || '',
                supplier: data.supplier || '',
                createdAt: tsToIso(data.createdAt),
                updatedAt: tsToIso(data.updatedAt),
              };
            })
          );
        },
        (err) => handleFirestoreError(err, OperationType.LIST, `stores/${sid}/products`)
      )
    );

    // Sales
    unsubs.push(
      onSnapshot(
        query(collection(db, `stores/${sid}/sales`), orderBy('createdAt', 'desc'), limit(200)),
        (snap) => {
          setSales(
            snap.docs.map((d) => {
              const data = d.data();
              return {
                id: d.id,
                receiptNumber: data.receiptNumber,
                cashierId: data.cashierId,
                cashierName: data.cashierName,
                customerId: data.customerId,
                customerName: data.customerName,
                items: data.items || [],
                subtotal: Number(data.subtotal) || 0,
                discountAmount: Number(data.discountAmount) || 0,
                totalAmount: Number(data.totalAmount) || 0,
                totalCost: Number(data.totalCost) || 0,
                paymentMethod: data.paymentMethod,
                cashPaid: Number(data.cashPaid) || 0,
                cardPaid: Number(data.cardPaid) || 0,
                changeAmount: Number(data.changeAmount) || 0,
                returnedAmount: Number(data.returnedAmount) || 0,
                status: data.status,
                note: data.note,
                createdAt: tsToIso(data.createdAt),
                updatedAt: tsToIso(data.updatedAt),
              };
            })
          );
        },
        (err) => handleFirestoreError(err, OperationType.LIST, `stores/${sid}/sales`)
      )
    );

    // Returns
    unsubs.push(
      onSnapshot(
        query(collection(db, `stores/${sid}/returns`), orderBy('createdAt', 'desc'), limit(100)),
        (snap) => {
          setReturns(
            snap.docs.map((d) => {
              const data = d.data();
              return {
                id: d.id,
                saleId: data.saleId,
                receiptNumber: data.receiptNumber,
                items: data.items || [],
                refundAmount: Number(data.refundAmount) || 0,
                refundCost: Number(data.refundCost) || 0,
                refundMethod: data.refundMethod,
                reason: data.reason,
                processedBy: data.processedBy,
                processedByName: data.processedByName,
                createdAt: tsToIso(data.createdAt),
              };
            })
          );
        },
        (err) => handleFirestoreError(err, OperationType.LIST, `stores/${sid}/returns`)
      )
    );

    // Stock movements
    unsubs.push(
      onSnapshot(
        query(collection(db, `stores/${sid}/stockMovements`), orderBy('createdAt', 'desc'), limit(150)),
        (snap) => {
          setStockMovements(
            snap.docs.map((d) => {
              const data = d.data();
              return {
                id: d.id,
                productId: data.productId,
                productName: data.productName,
                type: data.type,
                quantityDelta: Number(data.quantityDelta) || 0,
                previousStock: Number(data.previousStock) || 0,
                newStock: Number(data.newStock) || 0,
                reason: data.reason,
                actorId: data.actorId,
                actorName: data.actorName,
                createdAt: tsToIso(data.createdAt),
              };
            })
          );
        },
        (err) => handleFirestoreError(err, OperationType.LIST, `stores/${sid}/stockMovements`)
      )
    );

    // Customers (admin & cashier)
    if (session.role === 'admin' || session.role === 'cashier') {
      unsubs.push(
        onSnapshot(
          query(collection(db, `stores/${sid}/customers`), orderBy('createdAt', 'desc'), limit(200)),
          (snap) => {
            setCustomers(
              snap.docs.map((d) => {
                const data = d.data();
                return {
                  id: d.id,
                  name: data.name,
                  phone: data.phone || '',
                  note: data.note || '',
                  totalSpent: Number(data.totalSpent) || 0,
                  purchasesCount: Number(data.purchasesCount) || 0,
                  createdAt: tsToIso(data.createdAt),
                  updatedAt: tsToIso(data.updatedAt),
                };
              })
            );
          },
          (err) => handleFirestoreError(err, OperationType.LIST, `stores/${sid}/customers`)
        )
      );
    } else {
      setCustomers([]);
    }

    // Admin-only collections: expenses, staff, invites, auditLogs
    if (session.role === 'admin') {
      unsubs.push(
        onSnapshot(
          query(collection(db, `stores/${sid}/expenses`), orderBy('createdAt', 'desc'), limit(150)),
          (snap) => {
            setExpenses(
              snap.docs.map((d) => {
                const data = d.data();
                return {
                  id: d.id,
                  title: data.title,
                  category: data.category,
                  amount: Number(data.amount) || 0,
                  expenseDate: data.expenseDate,
                  note: data.note || '',
                  createdBy: data.createdBy,
                  createdAt: tsToIso(data.createdAt),
                  updatedAt: tsToIso(data.updatedAt),
                };
              })
            );
          },
          (err) => handleFirestoreError(err, OperationType.LIST, `stores/${sid}/expenses`)
        )
      );

      unsubs.push(
        onSnapshot(
          query(collection(db, `stores/${sid}/staff`), limit(50)),
          (snap) => {
            setStaff(
              snap.docs.map((d) => {
                const data = d.data();
                return {
                  uid: d.id,
                  email: data.email,
                  displayName: data.displayName,
                  role: data.role,
                  active: Boolean(data.active),
                  createdAt: tsToIso(data.createdAt),
                  updatedAt: tsToIso(data.updatedAt),
                };
              })
            );
          },
          (err) => handleFirestoreError(err, OperationType.LIST, `stores/${sid}/staff`)
        )
      );

      unsubs.push(
        onSnapshot(
          query(collection(db, `stores/${sid}/invites`), limit(50)),
          (snap) => {
            setInvites(
              snap.docs.map((d) => {
                const data = d.data();
                return {
                  id: d.id,
                  email: data.email,
                  displayName: data.displayName || '',
                  role: data.role,
                  invitedBy: data.invitedBy,
                  createdAt: tsToIso(data.createdAt),
                };
              })
            );
          },
          (err) => handleFirestoreError(err, OperationType.LIST, `stores/${sid}/invites`)
        )
      );

      unsubs.push(
        onSnapshot(
          query(collection(db, `stores/${sid}/auditLogs`), orderBy('createdAt', 'desc'), limit(120)),
          (snap) => {
            setAuditLogs(
              snap.docs.map((d) => {
                const data = d.data();
                return {
                  id: d.id,
                  action: data.action,
                  entityType: data.entityType,
                  entityId: data.entityId,
                  summary: data.summary,
                  actorId: data.actorId,
                  actorName: data.actorName,
                  actorRole: data.actorRole,
                  createdAt: tsToIso(data.createdAt),
                };
              })
            );
          },
          (err) => handleFirestoreError(err, OperationType.LIST, `stores/${sid}/auditLogs`)
        )
      );
    } else {
      setExpenses([]);
      setStaff([]);
      setInvites([]);
      setAuditLogs([]);
    }

    return () => {
      unsubs.forEach((fn) => fn());
    };
  }, [authReady, session]);

  const signInWithGoogle = useCallback(async () => {
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setAuthError(
        err instanceof Error ? err.message : 'Google orqali kirish bekor qilindi yoki xatolik yuz berdi.'
      );
    }
  }, []);

  const enterDemoMode = useCallback(
    (role?: UserRole) => {
      const savedRole = (localStorage.getItem(DEMO_ROLE_KEY) as UserRole) || 'admin';
      const activeRole = role || savedRole;
      localStorage.setItem(DEMO_ROLE_KEY, activeRole);

      const demo = loadDemoState();
      syncFromDemoState(demo);

      const matchedStaff =
        demo.staff.find((s) => s.role === activeRole) || demo.staff[0] || INITIAL_STAFF[0];

      setPendingApproval(null);
      setAuthError(null);
      setSession({
        mode: 'demo',
        storeId: demo.store.id,
        uid: matchedStaff.uid,
        email: matchedStaff.email,
        displayName: matchedStaff.displayName,
        role: activeRole,
      });
    },
    [syncFromDemoState]
  );

  const switchDemoRole = useCallback(
    (role: UserRole) => {
      if (session?.mode !== 'demo') return;
      localStorage.setItem(DEMO_ROLE_KEY, role);
      const demo = loadDemoState();
      const matchedStaff =
        demo.staff.find((s) => s.role === role) || demo.staff[0] || INITIAL_STAFF[0];

      const log: AuditLog = {
        id: generateSafeId('log'),
        action: 'DEMO_ROLE_SWITCHED',
        entityType: 'staff',
        entityId: matchedStaff.uid,
        summary: `Demo rejimida rol "${role}" ga o‘zgartirildi`,
        actorId: matchedStaff.uid,
        actorName: matchedStaff.displayName,
        actorRole: role,
        createdAt: new Date().toISOString(),
      };
      persistDemoMutation((prev) => ({
        ...prev,
        auditLogs: [log, ...prev.auditLogs].slice(0, 200),
      }));

      setSession({
        mode: 'demo',
        storeId: demo.store.id,
        uid: matchedStaff.uid,
        email: matchedStaff.email,
        displayName: matchedStaff.displayName,
        role,
      });
    },
    [persistDemoMutation, session?.mode]
  );

  const createPersonalCloudStore = useCallback(
    async (storeName: string, seedSample: boolean) => {
      if (!firebaseUser) return;
      const storeId = sanitizeId(`store_${firebaseUser.uid}`);
      const email = (firebaseUser.email || '').toLowerCase();
      const displayName = sanitizeText(
        firebaseUser.displayName || email.split('@')[0] || 'Admin',
        100
      );

      try {
        await setDoc(doc(db, 'stores', storeId), {
          name: sanitizeText(storeName || 'Mening Do‘konim', BLUEPRINT_LIMITS.STORE_NAME_MAX),
          address: '',
          phone: '',
          receiptFooter: 'Xaridingiz uchun rahmat!',
          currency: 'UZS',
          ownerId: firebaseUser.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });

        await setDoc(doc(db, `stores/${storeId}/staff`, firebaseUser.uid), {
          uid: firebaseUser.uid,
          email,
          displayName,
          role: 'admin',
          active: true,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });

        if (seedSample) {
          const batch = writeBatch(db);
          for (const cat of INITIAL_CATEGORIES) {
            batch.set(doc(db, `stores/${storeId}/categories`, cat.id), {
              name: cat.name,
              description: cat.description,
              accentColor: cat.accentColor,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          }
          for (const prod of INITIAL_PRODUCTS.slice(0, 6)) {
            batch.set(doc(db, `stores/${storeId}/products`, prod.id), {
              name: prod.name,
              sku: prod.sku,
              barcode: prod.barcode,
              categoryId: prod.categoryId,
              categoryName: prod.categoryName,
              costPrice: prod.costPrice,
              salePrice: prod.salePrice,
              stock: prod.stock,
              minStock: prod.minStock,
              imageUrl: prod.imageUrl,
              supplier: prod.supplier,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          }
          await batch.commit();
        }

        setPendingApproval(null);
        setSession({
          mode: 'firebase',
          storeId,
          uid: firebaseUser.uid,
          email,
          displayName,
          role: 'admin',
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `stores/${storeId}`);
      }
    },
    [firebaseUser]
  );

  const logout = useCallback(async () => {
    if (session?.mode === 'firebase') {
      await signOut(auth);
    }
    setSession(null);
    setPendingApproval(null);
  }, [session?.mode]);

  const seedCloudSampleCatalog = useCallback(async () => {
    if (!session || session.mode !== 'firebase') return;
    if (session.role !== 'admin' && session.role !== 'warehouse') {
      throw new Error('Namuna katalogini yuklash uchun Admin yoki Omborchi huquqi kerak.');
    }
    const sid = session.storeId;
    try {
      const batch = writeBatch(db);
      for (const cat of INITIAL_CATEGORIES) {
        batch.set(doc(db, `stores/${sid}/categories`, cat.id), {
          name: cat.name,
          description: cat.description,
          accentColor: cat.accentColor,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      for (const prod of INITIAL_PRODUCTS) {
        batch.set(doc(db, `stores/${sid}/products`, prod.id), {
          name: prod.name,
          sku: prod.sku,
          barcode: prod.barcode,
          categoryId: prod.categoryId,
          categoryName: prod.categoryName,
          costPrice: prod.costPrice,
          salePrice: prod.salePrice,
          stock: prod.stock,
          minStock: prod.minStock,
          imageUrl: prod.imageUrl,
          supplier: prod.supplier,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
      await writeAuditLogCloud(
        session,
        'SAMPLE_CATALOG_SEEDED',
        'product',
        'catalog',
        'Boshlang‘ich namuna mahsulotlar va kategoriyalar yuklandi'
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `stores/${sid}/products`);
    }
  }, [session, writeAuditLogCloud]);

  const updateStoreSettings = useCallback(
    async (data: Partial<Pick<StoreSettings, 'name' | 'address' | 'phone' | 'receiptFooter'>>) => {
      if (!session || session.role !== 'admin') {
        throw new Error('Sozlamalarni faqat Admin o‘zgartira oladi.');
      }
      const cleanName = sanitizeText(data.name || store.name, BLUEPRINT_LIMITS.STORE_NAME_MAX);
      const cleanAddress = sanitizeText(data.address ?? store.address, BLUEPRINT_LIMITS.ADDRESS_MAX);
      const cleanPhone = sanitizeText(data.phone ?? store.phone, BLUEPRINT_LIMITS.PHONE_MAX);
      const cleanFooter = sanitizeText(
        data.receiptFooter ?? store.receiptFooter,
        BLUEPRINT_LIMITS.RECEIPT_FOOTER_MAX
      );

      if (session.mode === 'demo') {
        const now = new Date().toISOString();
        persistDemoMutation((prev) => ({
          ...prev,
          store: {
            ...prev.store,
            name: cleanName,
            address: cleanAddress,
            phone: cleanPhone,
            receiptFooter: cleanFooter,
            updatedAt: now,
          },
          auditLogs: [
            {
              id: generateSafeId('log'),
              action: 'STORE_SETTINGS_UPDATED',
              entityType: 'store',
              entityId: prev.store.id,
              summary: `Do‘kon sozlamalari yangilandi (${cleanName})`,
              actorId: session.uid,
              actorName: session.displayName,
              actorRole: session.role,
              createdAt: now,
            },
            ...prev.auditLogs,
          ],
        }));
        return;
      }

      try {
        await updateDoc(doc(db, 'stores', session.storeId), {
          name: cleanName,
          address: cleanAddress,
          phone: cleanPhone,
          receiptFooter: cleanFooter,
          updatedAt: serverTimestamp(),
        });
        await writeAuditLogCloud(
          session,
          'STORE_SETTINGS_UPDATED',
          'store',
          session.storeId,
          `Do‘kon sozlamalari yangilandi (${cleanName})`
        );
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `stores/${session.storeId}`);
      }
    },
    [persistDemoMutation, session, store, writeAuditLogCloud]
  );

  const saveCategory = useCallback(
    async (cat: { id?: string; name: string; description: string; accentColor: string }) => {
      if (!session || (session.role !== 'admin' && session.role !== 'warehouse')) {
        throw new Error('Kategoriyalarni boshqarish uchun ruxsat yo‘q.');
      }
      const cleanName = sanitizeText(cat.name, BLUEPRINT_LIMITS.CATEGORY_NAME_MAX);
      const cleanDesc = sanitizeText(cat.description, BLUEPRINT_LIMITS.CATEGORY_DESC_MAX);
      const cleanColor = sanitizeText(cat.accentColor || '#0EA5E9', 24);
      const catId = cat.id ? sanitizeId(cat.id) : generateSafeId('cat');

      if (session.mode === 'demo') {
        const now = new Date().toISOString();
        persistDemoMutation((prev) => {
          const existsIdx = prev.categories.findIndex((c) => c.id === catId);
          const nextCategories = [...prev.categories];
          if (existsIdx >= 0) {
            nextCategories[existsIdx] = {
              ...nextCategories[existsIdx],
              name: cleanName,
              description: cleanDesc,
              accentColor: cleanColor,
              updatedAt: now,
            };
          } else {
            nextCategories.push({
              id: catId,
              name: cleanName,
              description: cleanDesc,
              accentColor: cleanColor,
              createdAt: now,
              updatedAt: now,
            });
          }
          return {
            ...prev,
            categories: nextCategories,
            auditLogs: [
              {
                id: generateSafeId('log'),
                action: existsIdx >= 0 ? 'CATEGORY_UPDATED' : 'CATEGORY_CREATED',
                entityType: 'category',
                entityId: catId,
                summary: `Kategoriya saqlandi: ${cleanName}`,
                actorId: session.uid,
                actorName: session.displayName,
                actorRole: session.role,
                createdAt: now,
              },
              ...prev.auditLogs,
            ],
          };
        });
        return;
      }

      const path = `stores/${session.storeId}/categories`;
      try {
        if (cat.id) {
          await updateDoc(doc(db, path, catId), {
            name: cleanName,
            description: cleanDesc,
            accentColor: cleanColor,
            updatedAt: serverTimestamp(),
          });
        } else {
          await setDoc(doc(db, path, catId), {
            name: cleanName,
            description: cleanDesc,
            accentColor: cleanColor,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
        await writeAuditLogCloud(
          session,
          cat.id ? 'CATEGORY_UPDATED' : 'CATEGORY_CREATED',
          'category',
          catId,
          `Kategoriya saqlandi: ${cleanName}`
        );
      } catch (err) {
        handleFirestoreError(err, cat.id ? OperationType.UPDATE : OperationType.CREATE, `${path}/${catId}`);
      }
    },
    [persistDemoMutation, session, writeAuditLogCloud]
  );

  const deleteCategory = useCallback(
    async (categoryId: string) => {
      if (!session || (session.role !== 'admin' && session.role !== 'warehouse')) {
        throw new Error('Kategoriyani o‘chirish uchun ruxsat yo‘q.');
      }
      if (products.some((p) => p.categoryId === categoryId)) {
        throw new Error('Bu kategoriyada mahsulotlar mavjud. Avval mahsulotlarni boshqa kategoriyaga o‘tkazing.');
      }

      if (session.mode === 'demo') {
        const now = new Date().toISOString();
        persistDemoMutation((prev) => ({
          ...prev,
          categories: prev.categories.filter((c) => c.id !== categoryId),
          auditLogs: [
            {
              id: generateSafeId('log'),
              action: 'CATEGORY_DELETED',
              entityType: 'category',
              entityId: categoryId,
              summary: `Kategoriya o‘chirildi (${categoryId})`,
              actorId: session.uid,
              actorName: session.displayName,
              actorRole: session.role,
              createdAt: now,
            },
            ...prev.auditLogs,
          ],
        }));
        return;
      }

      const path = `stores/${session.storeId}/categories`;
      try {
        await deleteDoc(doc(db, path, categoryId));
        await writeAuditLogCloud(
          session,
          'CATEGORY_DELETED',
          'category',
          categoryId,
          `Kategoriya o‘chirildi (${categoryId})`
        );
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `${path}/${categoryId}`);
      }
    },
    [persistDemoMutation, products, session, writeAuditLogCloud]
  );

  const saveProduct = useCallback(
    async (prod: Omit<Product, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }) => {
      if (!session || (session.role !== 'admin' && session.role !== 'warehouse')) {
        throw new Error('Mahsulot qo‘shish yoki tahrirlash uchun Admin/Omborchi huquqi kerak.');
      }
      const prodId = prod.id ? sanitizeId(prod.id) : generateSafeId('prod');
      const payload = {
        name: sanitizeText(prod.name, BLUEPRINT_LIMITS.PRODUCT_NAME_MAX),
        sku: sanitizeId(prod.sku).slice(0, BLUEPRINT_LIMITS.SKU_MAX),
        barcode: sanitizeText(prod.barcode || '', BLUEPRINT_LIMITS.BARCODE_MAX),
        categoryId: sanitizeId(prod.categoryId),
        categoryName: sanitizeText(prod.categoryName, BLUEPRINT_LIMITS.CATEGORY_NAME_MAX),
        costPrice: Math.max(0, Math.round(Number(prod.costPrice) || 0)),
        salePrice: Math.max(0, Math.round(Number(prod.salePrice) || 0)),
        stock: Math.max(0, Math.floor(Number(prod.stock) || 0)),
        minStock: Math.max(0, Math.floor(Number(prod.minStock) || 0)),
        imageUrl: sanitizeText(prod.imageUrl || '', BLUEPRINT_LIMITS.IMAGE_URL_MAX),
        supplier: sanitizeText(prod.supplier || '', BLUEPRINT_LIMITS.SUPPLIER_MAX),
      };

      if (session.mode === 'demo') {
        const now = new Date().toISOString();
        persistDemoMutation((prev) => {
          const idx = prev.products.findIndex((p) => p.id === prodId);
          const nextProducts = [...prev.products];
          if (idx >= 0) {
            nextProducts[idx] = { ...nextProducts[idx], ...payload, updatedAt: now };
          } else {
            nextProducts.unshift({ id: prodId, ...payload, createdAt: now, updatedAt: now });
          }
          return {
            ...prev,
            products: nextProducts,
            auditLogs: [
              {
                id: generateSafeId('log'),
                action: idx >= 0 ? 'PRODUCT_UPDATED' : 'PRODUCT_CREATED',
                entityType: 'product',
                entityId: prodId,
                summary: `${payload.name} (${payload.sku}) saqlandi`,
                actorId: session.uid,
                actorName: session.displayName,
                actorRole: session.role,
                createdAt: now,
              },
              ...prev.auditLogs,
            ],
          };
        });
        return;
      }

      const path = `stores/${session.storeId}/products`;
      try {
        if (prod.id) {
          await updateDoc(doc(db, path, prodId), {
            ...payload,
            updatedAt: serverTimestamp(),
          });
        } else {
          await setDoc(doc(db, path, prodId), {
            ...payload,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
        await writeAuditLogCloud(
          session,
          prod.id ? 'PRODUCT_UPDATED' : 'PRODUCT_CREATED',
          'product',
          prodId,
          `${payload.name} (${payload.sku}) saqlandi`
        );
      } catch (err) {
        handleFirestoreError(err, prod.id ? OperationType.UPDATE : OperationType.CREATE, `${path}/${prodId}`);
      }
    },
    [persistDemoMutation, session, writeAuditLogCloud]
  );

  const deleteProduct = useCallback(
    async (productId: string) => {
      if (!session || (session.role !== 'admin' && session.role !== 'warehouse')) {
        throw new Error('Mahsulotni o‘chirish uchun ruxsat yo‘q.');
      }
      const target = products.find((p) => p.id === productId);

      if (session.mode === 'demo') {
        const now = new Date().toISOString();
        persistDemoMutation((prev) => ({
          ...prev,
          products: prev.products.filter((p) => p.id !== productId),
          auditLogs: [
            {
              id: generateSafeId('log'),
              action: 'PRODUCT_DELETED',
              entityType: 'product',
              entityId: productId,
              summary: `Mahsulot o‘chirildi: ${target?.name || productId}`,
              actorId: session.uid,
              actorName: session.displayName,
              actorRole: session.role,
              createdAt: now,
            },
            ...prev.auditLogs,
          ],
        }));
        return;
      }

      const path = `stores/${session.storeId}/products`;
      try {
        await deleteDoc(doc(db, path, productId));
        await writeAuditLogCloud(
          session,
          'PRODUCT_DELETED',
          'product',
          productId,
          `Mahsulot o‘chirildi: ${target?.name || productId}`
        );
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `${path}/${productId}`);
      }
    },
    [persistDemoMutation, products, session, writeAuditLogCloud]
  );

  const adjustProductStock = useCallback(
    async (input: {
      productId: string;
      newStock: number;
      type: Extract<StockMovementType, 'restock' | 'adjustment'>;
      reason: string;
    }) => {
      if (!session || (session.role !== 'admin' && session.role !== 'warehouse')) {
        throw new Error('Ombor qoldig‘ini o‘zgartirish uchun Admin/Omborchi huquqi kerak.');
      }
      const cleanNewStock = Math.max(0, Math.floor(input.newStock));
      const cleanReason = sanitizeText(input.reason || 'Ombor tuzatish', BLUEPRINT_LIMITS.REASON_MAX);
      const movId = generateSafeId('mov');

      if (session.mode === 'demo') {
        const now = new Date().toISOString();
        persistDemoMutation((prev) => {
          const target = prev.products.find((p) => p.id === input.productId);
          if (!target) return prev;
          const delta = cleanNewStock - target.stock;
          const nextProducts = prev.products.map((p) =>
            p.id === input.productId ? { ...p, stock: cleanNewStock, updatedAt: now } : p
          );
          const mov: StockMovement = {
            id: movId,
            productId: target.id,
            productName: target.name,
            type: input.type,
            quantityDelta: delta,
            previousStock: target.stock,
            newStock: cleanNewStock,
            reason: cleanReason,
            actorId: session.uid,
            actorName: session.displayName,
            createdAt: now,
          };
          return {
            ...prev,
            products: nextProducts,
            stockMovements: [mov, ...prev.stockMovements],
            auditLogs: [
              {
                id: generateSafeId('log'),
                action: 'STOCK_ADJUSTED',
                entityType: 'product',
                entityId: target.id,
                summary: `${target.name}: qoldiq ${target.stock} -> ${cleanNewStock} (${cleanReason})`,
                actorId: session.uid,
                actorName: session.displayName,
                actorRole: session.role,
                createdAt: now,
              },
              ...prev.auditLogs,
            ],
          };
        });
        return;
      }

      const sid = session.storeId;
      try {
        await runTransaction(db, async (tx) => {
          const prodRef = doc(db, `stores/${sid}/products`, input.productId);
          const prodSnap = await tx.get(prodRef);
          if (!prodSnap.exists()) {
            throw new Error('Mahsulot topilmadi.');
          }
          const prodData = prodSnap.data();
          const prevStock = Number(prodData.stock) || 0;
          const delta = cleanNewStock - prevStock;

          tx.update(prodRef, {
            stock: cleanNewStock,
            updatedAt: serverTimestamp(),
          });

          tx.set(doc(db, `stores/${sid}/stockMovements`, movId), {
            productId: input.productId,
            productName: sanitizeText(prodData.name, BLUEPRINT_LIMITS.PRODUCT_NAME_MAX),
            type: input.type,
            quantityDelta: delta,
            previousStock: prevStock,
            newStock: cleanNewStock,
            reason: cleanReason,
            actorId: session.uid,
            actorName: sanitizeText(session.displayName, 100),
            createdAt: serverTimestamp(),
          });
        });

        await writeAuditLogCloud(
          session,
          'STOCK_ADJUSTED',
          'product',
          input.productId,
          `Ombor qoldig‘i yangilandi -> ${cleanNewStock} dona (${cleanReason})`
        );
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `stores/${sid}/products/${input.productId}`);
      }
    },
    [persistDemoMutation, session, writeAuditLogCloud]
  );

  const completeSale = useCallback(
    async (input: {
      idempotencyKey: string;
      items: CartItem[];
      cartDiscountType: 'percent' | 'fixed';
      cartDiscountValue: number;
      subtotal: number;
      discountAmount: number;
      totalAmount: number;
      totalCost: number;
      paymentMethod: PaymentMethod;
      cashPaid: number;
      cardPaid: number;
      changeAmount: number;
      customerId?: string;
      customerName?: string;
      note?: string;
    }): Promise<Sale> => {
      if (!session || (session.role !== 'admin' && session.role !== 'cashier')) {
        throw new Error('Savdoni amalga oshirish uchun Kassir yoki Admin huquqi kerak.');
      }

      const check = validateCheckout(
        input.items,
        products,
        input.paymentMethod,
        input.totalAmount,
        input.cashPaid,
        input.cardPaid
      );
      if (!check.valid) {
        throw new Error(check.error);
      }

      const saleId = sanitizeId(input.idempotencyKey);
      const receiptNumber = `SK-${new Date().toISOString().slice(2, 10).replace(/-/g, '')}-${saleId.slice(-4).toUpperCase()}`;

      const saleItems = input.items.map((item) => {
        const rawLine = item.quantity * item.unitPrice;
        const lineDisc = Math.round((rawLine * (item.discountPercent || 0)) / 100);
        return {
          productId: item.productId,
          name: sanitizeText(item.name, BLUEPRINT_LIMITS.PRODUCT_NAME_MAX),
          sku: item.sku,
          quantity: item.quantity,
          returnedQuantity: 0,
          unitPrice: item.unitPrice,
          unitCost: item.unitCost,
          discountPercent: item.discountPercent || 0,
          lineTotal: Math.max(0, rawLine - lineDisc),
        };
      });

      if (session.mode === 'demo') {
        const currentDemo = loadDemoState();
        const existingSale = currentDemo.sales.find((s) => s.id === saleId);
        if (existingSale) {
          throw new Error('Bu savdo allaqachon yakunlangan (takroriy yuborish bloklandi).');
        }

        const now = new Date().toISOString();
        const newSale: Sale = {
          id: saleId,
          receiptNumber,
          cashierId: session.uid,
          cashierName: session.displayName,
          customerId: input.customerId,
          customerName: input.customerName,
          items: saleItems,
          subtotal: input.subtotal,
          discountAmount: input.discountAmount,
          totalAmount: input.totalAmount,
          totalCost: input.totalCost,
          paymentMethod: input.paymentMethod,
          cashPaid: input.cashPaid,
          cardPaid: input.cardPaid,
          changeAmount: check.changeAmount,
          returnedAmount: 0,
          status: 'completed',
          note: input.note ? sanitizeText(input.note, BLUEPRINT_LIMITS.NOTE_MAX) : undefined,
          createdAt: now,
          updatedAt: now,
        };

        persistDemoMutation((prev) => {
          const itemMap = new Map(input.items.map((i) => [i.productId, i]));
          const newMovements: StockMovement[] = [];
          const nextProducts = prev.products.map((p) => {
            const cartItem = itemMap.get(p.id);
            if (!cartItem) return p;
            if (p.stock < cartItem.quantity) {
              throw new Error(`"${p.name}" omborda yetarli emas.`);
            }
            const nextStock = p.stock - cartItem.quantity;
            newMovements.push({
              id: generateSafeId('mov'),
              productId: p.id,
              productName: p.name,
              type: 'sale',
              quantityDelta: -cartItem.quantity,
              previousStock: p.stock,
              newStock: nextStock,
              reason: `Savdo ${receiptNumber}`,
              actorId: session.uid,
              actorName: session.displayName,
              createdAt: now,
            });
            return { ...p, stock: nextStock, updatedAt: now };
          });

          const nextCustomers = prev.customers.map((c) =>
            c.id === input.customerId
              ? {
                  ...c,
                  totalSpent: c.totalSpent + input.totalAmount,
                  purchasesCount: c.purchasesCount + 1,
                  updatedAt: now,
                }
              : c
          );

          return {
            ...prev,
            products: nextProducts,
            sales: [newSale, ...prev.sales],
            customers: nextCustomers,
            stockMovements: [...newMovements, ...prev.stockMovements],
            auditLogs: [
              {
                id: generateSafeId('log'),
                action: 'SALE_COMPLETED',
                entityType: 'sale',
                entityId: saleId,
                summary: `${receiptNumber} cheki yakunlandi (${input.totalAmount} so‘m)`,
                actorId: session.uid,
                actorName: session.displayName,
                actorRole: session.role,
                createdAt: now,
              },
              ...prev.auditLogs,
            ],
          };
        });

        return newSale;
      }

      const sid = session.storeId;
      try {
        await runTransaction(db, async (tx) => {
          const saleRef = doc(db, `stores/${sid}/sales`, saleId);
          const existingSaleSnap = await tx.get(saleRef);
          if (existingSaleSnap.exists()) {
            throw new Error('Bu savdo allaqachon yakunlangan (takroriy savdo bloklandi).');
          }

          const prodSnaps = await Promise.all(
            input.items.map((item) => tx.get(doc(db, `stores/${sid}/products`, item.productId)))
          );

          let customerSnap = null;
          if (input.customerId) {
            customerSnap = await tx.get(doc(db, `stores/${sid}/customers`, input.customerId));
          }

          for (let i = 0; i < input.items.length; i++) {
            const cartItem = input.items[i];
            const snap = prodSnaps[i];
            if (!snap.exists()) {
              throw new Error(`"${cartItem.name}" omborda topilmadi.`);
            }
            const currentStock = Number(snap.data().stock) || 0;
            if (currentStock < cartItem.quantity) {
              throw new Error(
                `"${cartItem.name}" omborda yetarli emas. Mavjud: ${currentStock} dona.`
              );
            }
          }

          for (let i = 0; i < input.items.length; i++) {
            const cartItem = input.items[i];
            const snap = prodSnaps[i];
            if (!snap.exists()) continue;
            const currentStock = Number(snap.data().stock) || 0;
            const nextStock = currentStock - cartItem.quantity;

            tx.update(snap.ref, {
              stock: nextStock,
              updatedAt: serverTimestamp(),
            });

            const movId = generateSafeId('mov');
            tx.set(doc(db, `stores/${sid}/stockMovements`, movId), {
              productId: cartItem.productId,
              productName: sanitizeText(cartItem.name, BLUEPRINT_LIMITS.PRODUCT_NAME_MAX),
              type: 'sale',
              quantityDelta: -cartItem.quantity,
              previousStock: currentStock,
              newStock: nextStock,
              reason: `Savdo ${receiptNumber}`,
              actorId: session.uid,
              actorName: sanitizeText(session.displayName, 100),
              createdAt: serverTimestamp(),
            });
          }

          if (customerSnap && customerSnap.exists()) {
            const cData = customerSnap.data();
            tx.update(customerSnap.ref, {
              totalSpent: (Number(cData.totalSpent) || 0) + input.totalAmount,
              purchasesCount: (Number(cData.purchasesCount) || 0) + 1,
              updatedAt: serverTimestamp(),
            });
          }

          const salePayload: Record<string, unknown> = {
            receiptNumber,
            cashierId: session.uid,
            cashierName: sanitizeText(session.displayName, 100),
            items: saleItems,
            subtotal: input.subtotal,
            discountAmount: input.discountAmount,
            totalAmount: input.totalAmount,
            totalCost: input.totalCost,
            paymentMethod: input.paymentMethod,
            cashPaid: input.cashPaid,
            cardPaid: input.cardPaid,
            changeAmount: check.changeAmount,
            returnedAmount: 0,
            status: 'completed',
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          };
          if (input.customerId) salePayload.customerId = input.customerId;
          if (input.customerName) salePayload.customerName = sanitizeText(input.customerName, 120);
          if (input.note) salePayload.note = sanitizeText(input.note, BLUEPRINT_LIMITS.NOTE_MAX);

          tx.set(saleRef, salePayload);
        });

        await writeAuditLogCloud(
          session,
          'SALE_COMPLETED',
          'sale',
          saleId,
          `${receiptNumber} cheki yakunlandi (${input.totalAmount} so‘m)`
        );

        const nowIso = new Date().toISOString();
        return {
          id: saleId,
          receiptNumber,
          cashierId: session.uid,
          cashierName: session.displayName,
          customerId: input.customerId,
          customerName: input.customerName,
          items: saleItems,
          subtotal: input.subtotal,
          discountAmount: input.discountAmount,
          totalAmount: input.totalAmount,
          totalCost: input.totalCost,
          paymentMethod: input.paymentMethod,
          cashPaid: input.cashPaid,
          cardPaid: input.cardPaid,
          changeAmount: check.changeAmount,
          returnedAmount: 0,
          status: 'completed',
          note: input.note,
          createdAt: nowIso,
          updatedAt: nowIso,
        };
      } catch (err) {
        if (err instanceof Error && !err.message.includes('permission')) {
          throw err;
        }
        handleFirestoreError(err, OperationType.CREATE, `stores/${sid}/sales/${saleId}`);
      }
    },
    [persistDemoMutation, products, session, writeAuditLogCloud]
  );

  const processSaleReturn = useCallback(
    async (input: {
      saleId: string;
      items: Array<{ productId: string; quantity: number }>;
      refundMethod: RefundMethod;
      reason: string;
    }): Promise<SaleReturn> => {
      if (!session || (session.role !== 'admin' && session.role !== 'cashier')) {
        throw new Error('Mahsulot qaytarish uchun Kassir yoki Admin huquqi kerak.');
      }
      const cleanReason = sanitizeText(input.reason, BLUEPRINT_LIMITS.REASON_MAX);
      if (cleanReason.length < BLUEPRINT_LIMITS.REASON_MIN) {
        throw new Error('Qaytarish sababini kiriting.');
      }

      const returnId = generateSafeId('ret');

      if (session.mode === 'demo') {
        const now = new Date().toISOString();
        let createdReturn: SaleReturn | null = null;

        persistDemoMutation((prev) => {
          const sale = prev.sales.find((s) => s.id === input.saleId);
          if (!sale) throw new Error('Asl savdo topilmadi.');
          if (sale.status === 'voided') throw new Error('Bekor qilingan savdodan qaytarib bo‘lmaydi.');

          const returnReqMap = new Map(input.items.map((i) => [i.productId, i.quantity]));
          const returnItems: SaleReturn['items'] = [];
          let refundAmount = 0;
          let refundCost = 0;

          const updatedSaleItems = sale.items.map((si) => {
            const qty = Math.floor(returnReqMap.get(si.productId) || 0);
            if (qty <= 0) return si;
            const availableToReturn = si.quantity - (si.returnedQuantity || 0);
            if (qty > availableToReturn) {
              throw new Error(`"${si.name}" uchun ko‘pi bilan ${availableToReturn} dona qaytarish mumkin.`);
            }
            const unitEffectivePrice = Math.round(si.lineTotal / si.quantity);
            const lineRefund = unitEffectivePrice * qty;
            refundAmount += lineRefund;
            refundCost += si.unitCost * qty;
            returnItems.push({
              productId: si.productId,
              name: si.name,
              sku: si.sku,
              quantity: qty,
              unitPrice: unitEffectivePrice,
              unitCost: si.unitCost,
              lineRefund,
            });
            return { ...si, returnedQuantity: (si.returnedQuantity || 0) + qty };
          });

          if (returnItems.length === 0) {
            throw new Error('Qaytariladigan mahsulot miqdorini tanlang.');
          }

          const newReturnedTotal = Math.min(sale.totalAmount, sale.returnedAmount + refundAmount);
          const allReturned = updatedSaleItems.every((si) => si.returnedQuantity >= si.quantity);
          const newStatus = allReturned ? 'returned' : 'partially_returned';

          createdReturn = {
            id: returnId,
            saleId: sale.id,
            receiptNumber: sale.receiptNumber,
            items: returnItems,
            refundAmount,
            refundCost,
            refundMethod: input.refundMethod,
            reason: cleanReason,
            processedBy: session.uid,
            processedByName: session.displayName,
            createdAt: now,
          };

          const retMap = new Map(returnItems.map((r) => [r.productId, r.quantity]));
          const newMovs: StockMovement[] = [];
          const nextProducts = prev.products.map((p) => {
            const rq = retMap.get(p.id);
            if (!rq) return p;
            const nextStock = p.stock + rq;
            newMovs.push({
              id: generateSafeId('mov'),
              productId: p.id,
              productName: p.name,
              type: 'return',
              quantityDelta: rq,
              previousStock: p.stock,
              newStock: nextStock,
              reason: `Qaytarish (${sale.receiptNumber}): ${cleanReason}`,
              actorId: session.uid,
              actorName: session.displayName,
              createdAt: now,
            });
            return { ...p, stock: nextStock, updatedAt: now };
          });

          return {
            ...prev,
            products: nextProducts,
            sales: prev.sales.map((s) =>
              s.id === sale.id
                ? {
                    ...s,
                    items: updatedSaleItems,
                    returnedAmount: newReturnedTotal,
                    status: newStatus,
                    updatedAt: now,
                  }
                : s
            ),
            returns: [createdReturn, ...prev.returns],
            stockMovements: [...newMovs, ...prev.stockMovements],
            auditLogs: [
              {
                id: generateSafeId('log'),
                action: 'RETURN_PROCESSED',
                entityType: 'return',
                entityId: returnId,
                summary: `${sale.receiptNumber} cheki bo‘yicha ${refundAmount} so‘m qaytarildi`,
                actorId: session.uid,
                actorName: session.displayName,
                actorRole: session.role,
                createdAt: now,
              },
              ...prev.auditLogs,
            ],
          };
        });

        return createdReturn!;
      }

      const sid = session.storeId;
      try {
        let resultReturn: SaleReturn | null = null;

        await runTransaction(db, async (tx) => {
          const saleRef = doc(db, `stores/${sid}/sales`, input.saleId);
          const saleSnap = await tx.get(saleRef);
          if (!saleSnap.exists()) throw new Error('Asl savdo topilmadi.');

          const saleData = saleSnap.data() as Sale;
          if (saleData.status === 'voided') throw new Error('Bekor qilingan savdodan qaytarib bo‘lmaydi.');

          const returnReqMap = new Map(input.items.map((i) => [i.productId, i.quantity]));
          const returnItems: SaleReturn['items'] = [];
          let refundAmount = 0;
          let refundCost = 0;
          let totalReturnedQty = 0;
          let totalOriginalQty = 0;

          for (const si of saleData.items) {
            totalOriginalQty += si.quantity;
            const priorReturned = prevReturnedForProduct(returns, input.saleId, si.productId);
            const qty = Math.floor(returnReqMap.get(si.productId) || 0);
            totalReturnedQty += priorReturned + qty;
            if (qty <= 0) continue;

            const availableToReturn = si.quantity - priorReturned;
            if (qty > availableToReturn) {
              throw new Error(`"${si.name}" uchun ko‘pi bilan ${availableToReturn} dona qaytarish mumkin.`);
            }
            const unitEffectivePrice = Math.round(si.lineTotal / si.quantity);
            const lineRefund = unitEffectivePrice * qty;
            refundAmount += lineRefund;
            refundCost += si.unitCost * qty;
            returnItems.push({
              productId: si.productId,
              name: si.name,
              sku: si.sku,
              quantity: qty,
              unitPrice: unitEffectivePrice,
              unitCost: si.unitCost,
              lineRefund,
            });
          }

          if (returnItems.length === 0 || refundAmount <= 0) {
            throw new Error('Qaytariladigan mahsulot miqdorini tanlang.');
          }

          const prodSnaps = await Promise.all(
            returnItems.map((ri) => tx.get(doc(db, `stores/${sid}/products`, ri.productId)))
          );

          for (let i = 0; i < returnItems.length; i++) {
            const ri = returnItems[i];
            const pSnap = prodSnaps[i];
            if (!pSnap.exists()) continue;
            const prevStock = Number(pSnap.data().stock) || 0;
            const nextStock = prevStock + ri.quantity;

            tx.update(pSnap.ref, {
              stock: nextStock,
              updatedAt: serverTimestamp(),
            });

            tx.set(doc(db, `stores/${sid}/stockMovements`, generateSafeId('mov')), {
              productId: ri.productId,
              productName: sanitizeText(ri.name, BLUEPRINT_LIMITS.PRODUCT_NAME_MAX),
              type: 'return',
              quantityDelta: ri.quantity,
              previousStock: prevStock,
              newStock: nextStock,
              reason: `Qaytarish (${saleData.receiptNumber}): ${cleanReason}`,
              actorId: session.uid,
              actorName: sanitizeText(session.displayName, 100),
              createdAt: serverTimestamp(),
            });
          }

          const newReturnedTotal = Math.min(saleData.totalAmount, (Number(saleData.returnedAmount) || 0) + refundAmount);
          const newStatus = totalReturnedQty >= totalOriginalQty ? 'returned' : 'partially_returned';

          tx.update(saleRef, {
            returnedAmount: newReturnedTotal,
            status: newStatus,
            updatedAt: serverTimestamp(),
          });

          tx.set(doc(db, `stores/${sid}/returns`, returnId), {
            saleId: input.saleId,
            receiptNumber: saleData.receiptNumber,
            items: returnItems,
            refundAmount,
            refundCost,
            refundMethod: input.refundMethod,
            reason: cleanReason,
            processedBy: session.uid,
            processedByName: sanitizeText(session.displayName, 100),
            createdAt: serverTimestamp(),
          });

          resultReturn = {
            id: returnId,
            saleId: input.saleId,
            receiptNumber: saleData.receiptNumber,
            items: returnItems,
            refundAmount,
            refundCost,
            refundMethod: input.refundMethod,
            reason: cleanReason,
            processedBy: session.uid,
            processedByName: session.displayName,
            createdAt: new Date().toISOString(),
          };
        });

        await writeAuditLogCloud(
          session,
          'RETURN_PROCESSED',
          'return',
          returnId,
          `Qaytarish rasmiylashtirildi (${resultReturn!.receiptNumber})`
        );

        return resultReturn!;
      } catch (err) {
        if (err instanceof Error && !err.message.includes('permission')) {
          throw err;
        }
        handleFirestoreError(err, OperationType.CREATE, `stores/${sid}/returns/${returnId}`);
      }
    },
    [persistDemoMutation, returns, session, writeAuditLogCloud]
  );

  const saveExpense = useCallback(
    async (exp: {
      id?: string;
      title: string;
      category: Expense['category'];
      amount: number;
      expenseDate: string;
      note?: string;
    }) => {
      if (!session || session.role !== 'admin') {
        throw new Error('Xarajatlarni faqat Admin boshqara oladi.');
      }
      const expId = exp.id ? sanitizeId(exp.id) : generateSafeId('exp');
      const payload = {
        title: sanitizeText(exp.title, BLUEPRINT_LIMITS.EXPENSE_TITLE_MAX),
        category: exp.category,
        amount: Math.max(1, Math.round(Number(exp.amount) || 0)),
        expenseDate: sanitizeText(exp.expenseDate || new Date().toISOString().slice(0, 10), 32),
        note: sanitizeText(exp.note || '', BLUEPRINT_LIMITS.NOTE_MAX),
      };

      if (session.mode === 'demo') {
        const now = new Date().toISOString();
        persistDemoMutation((prev) => {
          const idx = prev.expenses.findIndex((e) => e.id === expId);
          const next = [...prev.expenses];
          if (idx >= 0) {
            next[idx] = { ...next[idx], ...payload, updatedAt: now };
          } else {
            next.unshift({
              id: expId,
              ...payload,
              createdBy: session.uid,
              createdAt: now,
              updatedAt: now,
            });
          }
          return {
            ...prev,
            expenses: next,
            auditLogs: [
              {
                id: generateSafeId('log'),
                action: idx >= 0 ? 'EXPENSE_UPDATED' : 'EXPENSE_CREATED',
                entityType: 'expense',
                entityId: expId,
                summary: `Xarajat saqlandi: ${payload.title} (${payload.amount} so‘m)`,
                actorId: session.uid,
                actorName: session.displayName,
                actorRole: session.role,
                createdAt: now,
              },
              ...prev.auditLogs,
            ],
          };
        });
        return;
      }

      const path = `stores/${session.storeId}/expenses`;
      try {
        if (exp.id) {
          await updateDoc(doc(db, path, expId), {
            ...payload,
            updatedAt: serverTimestamp(),
          });
        } else {
          await setDoc(doc(db, path, expId), {
            ...payload,
            createdBy: session.uid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
        await writeAuditLogCloud(
          session,
          exp.id ? 'EXPENSE_UPDATED' : 'EXPENSE_CREATED',
          'expense',
          expId,
          `Xarajat saqlandi: ${payload.title} (${payload.amount} so‘m)`
        );
      } catch (err) {
        handleFirestoreError(err, exp.id ? OperationType.UPDATE : OperationType.CREATE, `${path}/${expId}`);
      }
    },
    [persistDemoMutation, session, writeAuditLogCloud]
  );

  const deleteExpense = useCallback(
    async (expenseId: string) => {
      if (!session || session.role !== 'admin') {
        throw new Error('Xarajatni faqat Admin o‘chira oladi.');
      }
      if (session.mode === 'demo') {
        const now = new Date().toISOString();
        persistDemoMutation((prev) => ({
          ...prev,
          expenses: prev.expenses.filter((e) => e.id !== expenseId),
          auditLogs: [
            {
              id: generateSafeId('log'),
              action: 'EXPENSE_DELETED',
              entityType: 'expense',
              entityId: expenseId,
              summary: `Xarajat o‘chirildi (${expenseId})`,
              actorId: session.uid,
              actorName: session.displayName,
              actorRole: session.role,
              createdAt: now,
            },
            ...prev.auditLogs,
          ],
        }));
        return;
      }

      const path = `stores/${session.storeId}/expenses`;
      try {
        await deleteDoc(doc(db, path, expenseId));
        await writeAuditLogCloud(
          session,
          'EXPENSE_DELETED',
          'expense',
          expenseId,
          `Xarajat o‘chirildi (${expenseId})`
        );
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `${path}/${expenseId}`);
      }
    },
    [persistDemoMutation, session, writeAuditLogCloud]
  );

  const saveCustomer = useCallback(
    async (cust: { id?: string; name: string; phone: string; note?: string }) => {
      if (!session || (session.role !== 'admin' && session.role !== 'cashier')) {
        throw new Error('Mijozlarni boshqarish uchun ruxsat yo‘q.');
      }
      const custId = cust.id ? sanitizeId(cust.id) : generateSafeId('cust');
      const cleanName = sanitizeText(cust.name, BLUEPRINT_LIMITS.CUSTOMER_NAME_MAX);
      const cleanPhone = sanitizeText(cust.phone, BLUEPRINT_LIMITS.PHONE_MAX);
      const cleanNote = sanitizeText(cust.note || '', BLUEPRINT_LIMITS.CATEGORY_DESC_MAX);

      if (session.mode === 'demo') {
        const now = new Date().toISOString();
        persistDemoMutation((prev) => {
          const idx = prev.customers.findIndex((c) => c.id === custId);
          const next = [...prev.customers];
          if (idx >= 0) {
            next[idx] = {
              ...next[idx],
              name: cleanName,
              phone: cleanPhone,
              note: cleanNote,
              updatedAt: now,
            };
          } else {
            next.unshift({
              id: custId,
              name: cleanName,
              phone: cleanPhone,
              note: cleanNote,
              totalSpent: 0,
              purchasesCount: 0,
              createdAt: now,
              updatedAt: now,
            });
          }
          return { ...prev, customers: next };
        });
        return;
      }

      const path = `stores/${session.storeId}/customers`;
      try {
        if (cust.id) {
          await updateDoc(doc(db, path, custId), {
            name: cleanName,
            phone: cleanPhone,
            note: cleanNote,
            updatedAt: serverTimestamp(),
          });
        } else {
          await setDoc(doc(db, path, custId), {
            name: cleanName,
            phone: cleanPhone,
            note: cleanNote,
            totalSpent: 0,
            purchasesCount: 0,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      } catch (err) {
        handleFirestoreError(err, cust.id ? OperationType.UPDATE : OperationType.CREATE, `${path}/${custId}`);
      }
    },
    [persistDemoMutation, session]
  );

  const deleteCustomer = useCallback(
    async (customerId: string) => {
      if (!session || session.role !== 'admin') {
        throw new Error('Mijozni faqat Admin o‘chira oladi.');
      }
      if (session.mode === 'demo') {
        persistDemoMutation((prev) => ({
          ...prev,
          customers: prev.customers.filter((c) => c.id !== customerId),
        }));
        return;
      }
      const path = `stores/${session.storeId}/customers`;
      try {
        await deleteDoc(doc(db, path, customerId));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `${path}/${customerId}`);
      }
    },
    [persistDemoMutation, session]
  );

  const inviteStaffByEmail = useCallback(
    async (input: { email: string; displayName: string; role: UserRole }) => {
      if (!session || session.role !== 'admin') {
        throw new Error('Xodimlarni faqat Admin taklif qila oladi.');
      }
      const cleanEmail = sanitizeText(input.email.toLowerCase(), BLUEPRINT_LIMITS.EMAIL_MAX);
      const cleanName = sanitizeText(input.displayName, BLUEPRINT_LIMITS.STAFF_NAME_MAX);
      if (!cleanEmail.includes('@')) {
        throw new Error('To‘g‘ri elektron pochta manzilini kiriting.');
      }

      if (session.mode === 'demo') {
        const now = new Date().toISOString();
        persistDemoMutation((prev) => ({
          ...prev,
          invites: [
            {
              id: cleanEmail,
              email: cleanEmail,
              displayName: cleanName,
              role: input.role,
              invitedBy: session.uid,
              createdAt: now,
            },
            ...prev.invites.filter((i) => i.email !== cleanEmail),
          ],
          auditLogs: [
            {
              id: generateSafeId('log'),
              action: 'STAFF_INVITED',
              entityType: 'invite',
              entityId: cleanEmail,
              summary: `${cleanEmail} (${input.role}) taklif qilindi`,
              actorId: session.uid,
              actorName: session.displayName,
              actorRole: session.role,
              createdAt: now,
            },
            ...prev.auditLogs,
          ],
        }));
        return;
      }

      const path = `stores/${session.storeId}/invites`;
      try {
        await setDoc(doc(db, path, cleanEmail), {
          email: cleanEmail,
          displayName: cleanName,
          role: input.role,
          invitedBy: session.uid,
          createdAt: serverTimestamp(),
        });
        await writeAuditLogCloud(
          session,
          'STAFF_INVITED',
          'invite',
          cleanEmail,
          `${cleanEmail} (${input.role}) xodim sifatida taklif qilindi`
        );
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `${path}/${cleanEmail}`);
      }
    },
    [persistDemoMutation, session, writeAuditLogCloud]
  );

  const updateStaffRoleOrStatus = useCallback(
    async (input: { uid: string; role: UserRole; active: boolean }) => {
      if (!session || session.role !== 'admin') {
        throw new Error('Xodim rollarini faqat Admin o‘zgartira oladi.');
      }

      if (session.mode === 'demo') {
        const now = new Date().toISOString();
        persistDemoMutation((prev) => ({
          ...prev,
          staff: prev.staff.map((s) =>
            s.uid === input.uid ? { ...s, role: input.role, active: input.active, updatedAt: now } : s
          ),
          auditLogs: [
            {
              id: generateSafeId('log'),
              action: 'STAFF_ROLE_UPDATED',
              entityType: 'staff',
              entityId: input.uid,
              summary: `Xodim (${input.uid}) roli=${input.role}, faol=${input.active}`,
              actorId: session.uid,
              actorName: session.displayName,
              actorRole: session.role,
              createdAt: now,
            },
            ...prev.auditLogs,
          ],
        }));
        return;
      }

      const path = `stores/${session.storeId}/staff`;
      try {
        await updateDoc(doc(db, path, input.uid), {
          role: input.role,
          active: input.active,
          updatedAt: serverTimestamp(),
        });
        await writeAuditLogCloud(
          session,
          'STAFF_ROLE_UPDATED',
          'staff',
          input.uid,
          `Xodim (${input.uid}) roli=${input.role}, holati=${input.active ? 'faol' : 'nofaol'}`
        );
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `${path}/${input.uid}`);
      }
    },
    [persistDemoMutation, session, writeAuditLogCloud]
  );

  const removeStaffInvite = useCallback(
    async (email: string) => {
      if (!session || session.role !== 'admin') {
        throw new Error('Taklifni faqat Admin bekor qila oladi.');
      }
      if (session.mode === 'demo') {
        persistDemoMutation((prev) => ({
          ...prev,
          invites: prev.invites.filter((i) => i.email !== email),
        }));
        return;
      }
      const path = `stores/${session.storeId}/invites`;
      try {
        await deleteDoc(doc(db, path, email));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `${path}/${email}`);
      }
    },
    [persistDemoMutation, session]
  );

  const exportBackupJson = useCallback((): StoreBackupPayload => {
    return {
      version: 1,
      exportedAt: new Date().toISOString(),
      store,
      categories,
      products,
      sales,
      returns,
      expenses,
      customers,
      stockMovements,
    };
  }, [categories, customers, expenses, products, returns, sales, stockMovements, store]);

  const restoreBackupJson = useCallback(
    async (raw: unknown) => {
      if (!session || session.role !== 'admin') {
        throw new Error('Zaxira nusxani tiklash uchun Admin huquqi kerak.');
      }
      const validated = validateBackupPayload(raw);
      if (!validated.valid || !validated.data) {
        throw new Error(validated.error || 'Zaxira fayli yaroqsiz.');
      }
      const backup = validated.data;

      if (session.mode === 'demo') {
        const now = new Date().toISOString();
        persistDemoMutation((prev) => ({
          ...prev,
          store: { ...backup.store, id: prev.store.id, updatedAt: now },
          categories: backup.categories,
          products: backup.products,
          sales: backup.sales,
          returns: backup.returns,
          expenses: backup.expenses,
          customers: backup.customers,
          stockMovements: backup.stockMovements,
          auditLogs: [
            {
              id: generateSafeId('log'),
              action: 'BACKUP_RESTORED',
              entityType: 'store',
              entityId: prev.store.id,
              summary: `Zaxira nusxa tiklandi (${backup.products.length} mahsulot, ${backup.sales.length} savdo)`,
              actorId: session.uid,
              actorName: session.displayName,
              actorRole: session.role,
              createdAt: now,
            },
            ...prev.auditLogs,
          ],
        }));
        return;
      }

      const sid = session.storeId;
      try {
        const batch = writeBatch(db);
        batch.update(doc(db, 'stores', sid), {
          name: sanitizeText(backup.store.name, BLUEPRINT_LIMITS.STORE_NAME_MAX),
          address: sanitizeText(backup.store.address || '', BLUEPRINT_LIMITS.ADDRESS_MAX),
          phone: sanitizeText(backup.store.phone || '', BLUEPRINT_LIMITS.PHONE_MAX),
          receiptFooter: sanitizeText(backup.store.receiptFooter || '', BLUEPRINT_LIMITS.RECEIPT_FOOTER_MAX),
          updatedAt: serverTimestamp(),
        });

        for (const cat of backup.categories.slice(0, 80)) {
          const cid = sanitizeId(cat.id);
          batch.set(doc(db, `stores/${sid}/categories`, cid), {
            name: sanitizeText(cat.name, BLUEPRINT_LIMITS.CATEGORY_NAME_MAX),
            description: sanitizeText(cat.description || '', BLUEPRINT_LIMITS.CATEGORY_DESC_MAX),
            accentColor: sanitizeText(cat.accentColor || '#0EA5E9', 24),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }

        for (const prod of backup.products.slice(0, 200)) {
          const pid = sanitizeId(prod.id);
          batch.set(doc(db, `stores/${sid}/products`, pid), {
            name: sanitizeText(prod.name, BLUEPRINT_LIMITS.PRODUCT_NAME_MAX),
            sku: sanitizeId(prod.sku).slice(0, BLUEPRINT_LIMITS.SKU_MAX),
            barcode: sanitizeText(prod.barcode || '', BLUEPRINT_LIMITS.BARCODE_MAX),
            categoryId: sanitizeId(prod.categoryId),
            categoryName: sanitizeText(prod.categoryName, BLUEPRINT_LIMITS.CATEGORY_NAME_MAX),
            costPrice: Math.max(0, Number(prod.costPrice) || 0),
            salePrice: Math.max(0, Number(prod.salePrice) || 0),
            stock: Math.max(0, Number(prod.stock) || 0),
            minStock: Math.max(0, Number(prod.minStock) || 0),
            imageUrl: sanitizeText(prod.imageUrl || '', BLUEPRINT_LIMITS.IMAGE_URL_MAX),
            supplier: sanitizeText(prod.supplier || '', BLUEPRINT_LIMITS.SUPPLIER_MAX),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }

        await batch.commit();
        await writeAuditLogCloud(
          session,
          'BACKUP_RESTORED',
          'store',
          sid,
          `Zaxira nusxa tiklandi (${backup.categories.length} kategoriya, ${backup.products.length} mahsulot)`
        );
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `stores/${sid}`);
      }
    },
    [persistDemoMutation, session, writeAuditLogCloud]
  );

  const resetDemoData = useCallback(() => {
    if (session?.mode !== 'demo') return;
    const initial = getDefaultDemoState();
    localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(initial));
    syncFromDemoState(initial);
  }, [session?.mode, syncFromDemoState]);

  const value = useMemo<StoreContextValue>(
    () => ({
      authReady,
      firebaseUser,
      session,
      pendingApproval,
      store,
      categories,
      products,
      sales,
      returns,
      expenses,
      customers,
      staff,
      invites,
      stockMovements,
      auditLogs,
      loadingData,
      authError,
      signInWithGoogle,
      enterDemoMode,
      switchDemoRole,
      createPersonalCloudStore,
      logout,
      updateStoreSettings,
      seedCloudSampleCatalog,
      exportBackupJson,
      restoreBackupJson,
      resetDemoData,
      saveCategory,
      deleteCategory,
      saveProduct,
      deleteProduct,
      adjustProductStock,
      completeSale,
      processSaleReturn,
      saveExpense,
      deleteExpense,
      saveCustomer,
      deleteCustomer,
      inviteStaffByEmail,
      updateStaffRoleOrStatus,
      removeStaffInvite,
    }),
    [
      adjustProductStock,
      auditLogs,
      authError,
      authReady,
      categories,
      completeSale,
      createPersonalCloudStore,
      customers,
      deleteCategory,
      deleteCustomer,
      deleteExpense,
      deleteProduct,
      enterDemoMode,
      expenses,
      exportBackupJson,
      firebaseUser,
      inviteStaffByEmail,
      invites,
      loadingData,
      logout,
      pendingApproval,
      processSaleReturn,
      products,
      removeStaffInvite,
      resetDemoData,
      restoreBackupJson,
      returns,
      sales,
      saveCategory,
      saveCustomer,
      saveExpense,
      saveProduct,
      seedCloudSampleCatalog,
      session,
      signInWithGoogle,
      staff,
      stockMovements,
      store,
      switchDemoRole,
      updateStaffRoleOrStatus,
      updateStoreSettings,
    ]
  );

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

function prevReturnedForProduct(allReturns: SaleReturn[], saleId: string, productId: string): number {
  return allReturns
    .filter((r) => r.saleId === saleId)
    .reduce((sum, r) => {
      const matched = r.items.find((i) => i.productId === productId);
      return sum + (matched ? matched.quantity : 0);
    }, 0);
}

export function useStore(): StoreContextValue {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used inside StoreProvider');
  return ctx;
}
