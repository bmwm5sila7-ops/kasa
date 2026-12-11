import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  Barcode,
  CheckCircle2,
  CreditCard,
  Minus,
  Plus,
  Search,
  ShoppingBag,
  Trash2,
  UserCheck,
  X,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import {
  calculateCartTotals,
  formatUZS,
  generateSafeId,
  validateCheckout,
} from '../lib/validation';
import type { CartItem, PaymentMethod, Product, Sale } from '../types/pos';
import { ProductVisual } from './ProductVisual';
import { ReceiptModal } from './ReceiptModal';

export function PosView() {
  const { store, categories, products, customers, completeSale } = useStore();

  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [mobileTab, setMobileTab] = useState<'catalog' | 'cart'>('catalog');

  const [cart, setCart] = useState<CartItem[]>([]);
  const [cartDiscountType, setCartDiscountType] = useState<'percent' | 'fixed'>('fixed');
  const [cartDiscountValue, setCartDiscountValue] = useState<number>(0);
  const [selectedCustomerId, setSelectedCustomerId] = useState<string>('');
  const [idempotencyKey, setIdempotencyKey] = useState<string>(() => generateSafeId('sale'));

  const [posNotice, setPosNotice] = useState<string | null>(null);
  const [confirmCancelOpen, setConfirmCancelOpen] = useState(false);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cash');
  const [cashPaid, setCashPaid] = useState<number>(0);
  const [cardPaid, setCardPaid] = useState<number>(0);
  const [saleNote, setSaleNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const [completedReceipt, setCompletedReceipt] = useState<Sale | null>(null);

  const productMap = useMemo(() => new Map(products.map((p) => [p.id, p])), [products]);

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      if (selectedCategory !== 'all' && p.categoryId !== selectedCategory) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        (p.barcode && p.barcode.toLowerCase().includes(q))
      );
    });
  }, [products, search, selectedCategory]);

  const totals = useMemo(
    () => calculateCartTotals(cart, cartDiscountType, cartDiscountValue),
    [cart, cartDiscountType, cartDiscountValue]
  );

  const addProductToCart = (product: Product) => {
    setPosNotice(null);
    if (product.stock <= 0) {
      setPosNotice(`"${product.name}" omborda tugagan (qoldiq: 0).`);
      return;
    }

    setCart((prev) => {
      const existing = prev.find((item) => item.productId === product.id);
      if (existing) {
        if (existing.quantity + 1 > product.stock) {
          setPosNotice(
            `"${product.name}" uchun maksimal ombor qoldig‘iga yetildi (${product.stock} dona).`
          );
          return prev;
        }
        return prev.map((item) =>
          item.productId === product.id
            ? { ...item, quantity: item.quantity + 1, maxStock: product.stock }
            : item
        );
      }
      return [
        ...prev,
        {
          productId: product.id,
          name: product.name,
          sku: product.sku,
          unitCost: product.costPrice,
          unitPrice: product.salePrice,
          quantity: 1,
          maxStock: product.stock,
          discountPercent: 0,
        },
      ];
    });
  };

  const handleBarcodeEnter = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== 'Enter') return;
    const q = search.trim().toLowerCase();
    if (!q) return;
    const exactMatch = products.find(
      (p) => p.barcode?.toLowerCase() === q || p.sku.toLowerCase() === q
    );
    if (exactMatch) {
      e.preventDefault();
      addProductToCart(exactMatch);
      setSearch('');
    }
  };

  const updateCartQuantity = (productId: string, nextQty: number) => {
    setPosNotice(null);
    const liveProduct = productMap.get(productId);
    const maxAvail = liveProduct ? liveProduct.stock : 0;

    if (nextQty <= 0) {
      setCart((prev) => prev.filter((item) => item.productId !== productId));
      return;
    }
    if (nextQty > maxAvail) {
      setPosNotice(`Omborda faqat ${maxAvail} dona mavjud.`);
      setCart((prev) =>
        prev.map((item) =>
          item.productId === productId ? { ...item, quantity: Math.max(1, maxAvail) } : item
        )
      );
      return;
    }
    setCart((prev) =>
      prev.map((item) =>
        item.productId === productId
          ? { ...item, quantity: Math.floor(nextQty), maxStock: maxAvail }
          : item
      )
    );
  };

  const updateItemDiscount = (productId: string, pct: number) => {
    const safePct = Math.min(100, Math.max(0, Number(pct) || 0));
    setCart((prev) =>
      prev.map((item) =>
        item.productId === productId ? { ...item, discountPercent: safePct } : item
      )
    );
  };

  const removeFromCart = (productId: string) => {
    setCart((prev) => prev.filter((item) => item.productId !== productId));
  };

  const clearCartConfirmed = () => {
    setCart([]);
    setCartDiscountValue(0);
    setSelectedCustomerId('');
    setPosNotice(null);
    setConfirmCancelOpen(false);
    setIdempotencyKey(generateSafeId('sale'));
  };

  const openCheckoutModal = () => {
    setCheckoutError(null);
    setPaymentMethod('cash');
    setCashPaid(totals.totalAmount);
    setCardPaid(0);
    setSaleNote('');
    setCheckoutOpen(true);
  };

  const handleSelectPaymentMethod = (method: PaymentMethod) => {
    setPaymentMethod(method);
    setCheckoutError(null);
    if (method === 'cash') {
      setCashPaid(totals.totalAmount);
      setCardPaid(0);
    } else if (method === 'card_recorded' || method === 'transfer_recorded') {
      setCashPaid(0);
      setCardPaid(totals.totalAmount);
    } else if (method === 'mixed') {
      const half = Math.round(totals.totalAmount / 2);
      setCashPaid(half);
      setCardPaid(totals.totalAmount - half);
    }
  };

  const liveCheckoutCheck = useMemo(
    () =>
      validateCheckout(
        cart,
        products,
        paymentMethod,
        totals.totalAmount,
        cashPaid,
        cardPaid
      ),
    [cart, products, paymentMethod, totals.totalAmount, cashPaid, cardPaid]
  );

  const handleConfirmSale = async () => {
    if (submitting) return;
    if (!liveCheckoutCheck.valid) {
      setCheckoutError(liveCheckoutCheck.error || 'To‘lov ma’lumotlarini tekshiring.');
      return;
    }

    setSubmitting(true);
    setCheckoutError(null);
    try {
      const selectedCustomer = customers.find((c) => c.id === selectedCustomerId);
      const sale = await completeSale({
        idempotencyKey,
        items: cart,
        cartDiscountType,
        cartDiscountValue,
        subtotal: totals.subtotal,
        discountAmount: totals.totalDiscount,
        totalAmount: totals.totalAmount,
        totalCost: totals.totalCost,
        paymentMethod,
        cashPaid: paymentMethod === 'card_recorded' || paymentMethod === 'transfer_recorded' ? 0 : cashPaid,
        cardPaid: paymentMethod === 'cash' ? 0 : cardPaid,
        changeAmount: liveCheckoutCheck.changeAmount,
        customerId: selectedCustomer?.id,
        customerName: selectedCustomer?.name,
        note: saleNote,
      });

      setCheckoutOpen(false);
      setCart([]);
      setCartDiscountValue(0);
      setSelectedCustomerId('');
      setIdempotencyKey(generateSafeId('sale'));
      setCompletedReceipt(sale);
    } catch (err) {
      setCheckoutError(err instanceof Error ? err.message : 'Savdoni yakunlashda xatolik yuz berdi.');
    } finally {
      setSubmitting(false);
    }
  };

  const totalItemsInCart = cart.reduce((acc, i) => acc + i.quantity, 0);

  return (
    <div className="space-y-4">
      {/* Mobile / Tablet View Switcher */}
      <div className="flex lg:hidden items-center gap-2 p-1 bg-[#0B1221] border border-slate-800 rounded-xl">
        <button
          type="button"
          onClick={() => setMobileTab('catalog')}
          className={`flex-1 py-2.5 px-4 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
            mobileTab === 'catalog'
              ? 'bg-sky-500 text-slate-950 font-semibold'
              : 'text-slate-400 hover:text-white'
          }`}
        >
          Mahsulotlar ({filteredProducts.length})
        </button>
        <button
          type="button"
          onClick={() => setMobileTab('cart')}
          className={`flex-1 py-2.5 px-4 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
            mobileTab === 'cart'
              ? 'bg-sky-500 text-slate-950 font-semibold'
              : 'text-slate-400 hover:text-white'
          }`}
        >
          Savatcha ({totalItemsInCart}) · {formatUZS(totals.totalAmount)}
        </button>
      </div>

      {posNotice && (
        <div className="px-4 py-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-200 text-sm flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-amber-400 shrink-0" />
            <span>{posNotice}</span>
          </div>
          <button
            type="button"
            onClick={() => setPosNotice(null)}
            className="text-amber-300 hover:text-white"
            aria-label="Yopish"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Desktop 2-column POS workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left: Product Search + Grid */}
        <div
          className={`lg:col-span-7 xl:col-span-8 space-y-4 ${
            mobileTab === 'cart' ? 'hidden lg:block' : 'block'
          }`}
        >
          {/* Search & Barcode bar */}
          <div className="bg-[#0B1221] border border-slate-800/90 rounded-xl p-4 space-y-3">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                onKeyDown={handleBarcodeEnter}
                placeholder="Mahsulot nomi, SKU yoki shtrix-kodni kiriting (Enter = tezkor qo‘shish)..."
                className="w-full pl-10 pr-10 py-3 rounded-lg bg-[#050A14] border border-slate-700 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-sky-400"
              />
              <Barcode className="w-4 h-4 text-sky-400/70 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>

            {/* Category filter segmented tabs */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
              <button
                type="button"
                onClick={() => setSelectedCategory('all')}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  selectedCategory === 'all'
                    ? 'bg-sky-500 text-slate-950 font-semibold'
                    : 'bg-[#050A14] text-slate-300 border border-slate-800 hover:border-slate-600'
                }`}
              >
                Barchasi
              </button>
              {categories.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setSelectedCategory(cat.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    selectedCategory === cat.id
                      ? 'bg-sky-500 text-slate-950 font-semibold'
                      : 'bg-[#050A14] text-slate-300 border border-slate-800 hover:border-slate-600'
                  }`}
                >
                  {cat.name}
                </button>
              ))}
            </div>
          </div>

          {/* Product Grid */}
          {filteredProducts.length === 0 ? (
            <div className="bg-[#0B1221] border border-slate-800/90 rounded-xl p-12 text-center space-y-2">
              <p className="text-base font-medium text-slate-200">Mahsulot topilmadi</p>
              <p className="text-sm text-slate-400">
                Qidiruv so‘zini o‘zgartiring yoki Mahsulotlar bo‘limidan yangi tovar qo‘shing.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-3.5">
              {filteredProducts.map((product) => {
                const inCart = cart.find((c) => c.productId === product.id);
                const outOfStock = product.stock <= 0;
                const lowStock = product.stock > 0 && product.stock <= product.minStock;

                return (
                  <button
                    key={product.id}
                    type="button"
                    disabled={outOfStock}
                    onClick={() => addProductToCart(product)}
                    className={`group text-left bg-[#0B1221] border rounded-xl p-3 flex flex-col justify-between gap-3 transition-all min-h-[210px] ${
                      outOfStock
                        ? 'border-slate-800/60 opacity-55 cursor-not-allowed'
                        : inCart
                        ? 'border-sky-400/70 shadow-[0_0_20px_rgba(14,165,233,0.12)]'
                        : 'border-slate-800/90 hover:border-sky-500/50 active:scale-[0.99]'
                    }`}
                  >
                    <div className="space-y-2.5 w-full">
                      <ProductVisual
                        src={product.imageUrl}
                        alt={product.name}
                        className="w-full h-28"
                      />
                      <div>
                        <div className="text-sm font-semibold text-slate-100 line-clamp-2 leading-snug">
                          {product.name}
                        </div>
                        <div className="text-[11px] text-slate-400 mt-1 font-mono truncate">
                          {product.sku} · {product.categoryName}
                        </div>
                      </div>
                    </div>

                    <div className="w-full pt-2 border-t border-slate-800/70 flex items-end justify-between gap-2">
                      <div>
                        <div className="text-sm font-mono font-bold text-white tabular-nums">
                          {formatUZS(product.salePrice)}
                        </div>
                        <div
                          className={`text-[11px] font-mono mt-0.5 ${
                            outOfStock
                              ? 'text-red-400'
                              : lowStock
                              ? 'text-amber-400'
                              : 'text-emerald-400'
                          }`}
                        >
                          {outOfStock
                            ? 'Tugagan (0)'
                            : `Qoldiq: ${product.stock} dona`}
                        </div>
                      </div>
                      {inCart && (
                        <span className="text-xs font-mono font-bold text-sky-400">
                          {inCart.quantity}x
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Right: Active Cart & Checkout */}
        <div
          className={`lg:col-span-5 xl:col-span-4 bg-[#0B1221] border border-slate-800/90 rounded-xl p-5 space-y-4 lg:sticky lg:top-20 ${
            mobileTab === 'catalog' ? 'hidden lg:block' : 'block'
          }`}
        >
          <div className="flex items-center justify-between border-b border-slate-800/80 pb-3">
            <div className="flex items-center gap-2">
              <ShoppingBag className="w-5 h-5 text-sky-400" />
              <h3 className="text-base font-display font-bold text-white">
                Joriy chek ({totalItemsInCart})
              </h3>
            </div>
            {cart.length > 0 && (
              <button
                type="button"
                onClick={() => setConfirmCancelOpen(true)}
                className="text-xs font-medium text-red-400 hover:text-red-300 transition-colors whitespace-nowrap"
              >
                Savdoni bekor qilish
              </button>
            )}
          </div>

          {/* Customer selection */}
          <div>
            <label className="flex items-center gap-1.5 text-xs text-slate-400 mb-1.5">
              <UserCheck className="w-3.5 h-3.5 text-sky-400" />
              Mijoz (ixtiyoriy)
            </label>
            <select
              value={selectedCustomerId}
              onChange={(e) => setSelectedCustomerId(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-[#050A14] border border-slate-700 text-xs text-slate-200 focus:outline-none focus:border-sky-400"
            >
              <option value="">Oddiy xaridor</option>
              {customers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} {c.phone ? `(${c.phone})` : ''}
                </option>
              ))}
            </select>
          </div>

          {/* Cart Items */}
          {cart.length === 0 ? (
            <div className="py-12 text-center space-y-2 border-y border-slate-800/60">
              <p className="text-sm font-medium text-slate-300">Savatcha bo‘sh</p>
              <p className="text-xs text-slate-400">
                Chap tarafdan mahsulotni bosing yoki shtrix-kodni skanerlang.
              </p>
            </div>
          ) : (
            <div className="max-h-[340px] overflow-y-auto divide-y divide-slate-800/70 pr-1">
              {cart.map((item) => {
                const rawLine = item.quantity * item.unitPrice;
                const lineTotal = Math.max(
                  0,
                  rawLine - Math.round((rawLine * item.discountPercent) / 100)
                );
                return (
                  <div key={item.productId} className="py-3 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-slate-100 leading-snug">
                          {item.name}
                        </div>
                        <div className="text-[11px] font-mono text-slate-400">
                          {formatUZS(item.unitPrice)} · Maks: {item.maxStock}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => removeFromCart(item.productId)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-red-400 hover:bg-slate-800/70 transition-colors"
                        aria-label="Olib tashlash"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => updateCartQuantity(item.productId, item.quantity - 1)}
                          className="w-9 h-9 rounded-lg bg-[#050A14] border border-slate-700 hover:border-slate-500 flex items-center justify-center text-slate-200"
                          aria-label="Kamaytirish"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <input
                          type="number"
                          min={1}
                          max={item.maxStock}
                          value={item.quantity}
                          onChange={(e) =>
                            updateCartQuantity(item.productId, Number(e.target.value) || 1)
                          }
                          className="w-14 h-9 text-center rounded-lg bg-[#050A14] border border-slate-700 font-mono text-sm text-white focus:outline-none focus:border-sky-400"
                        />
                        <button
                          type="button"
                          onClick={() => updateCartQuantity(item.productId, item.quantity + 1)}
                          className="w-9 h-9 rounded-lg bg-[#050A14] border border-slate-700 hover:border-slate-500 flex items-center justify-center text-slate-200"
                          aria-label="Oshirish"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <div className="flex items-center gap-2">
                        <div className="flex items-center gap-1 text-xs text-slate-400">
                          <span>-%</span>
                          <input
                            type="number"
                            min={0}
                            max={100}
                            value={item.discountPercent}
                            onChange={(e) =>
                              updateItemDiscount(item.productId, Number(e.target.value))
                            }
                            className="w-12 h-8 px-1.5 text-center rounded bg-[#050A14] border border-slate-800 font-mono text-xs text-slate-200"
                            title="Mahsulot chegirmasi (%)"
                          />
                        </div>
                        <div className="text-sm font-mono font-bold text-white tabular-nums min-w-[90px] text-right">
                          {formatUZS(lineTotal)}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Cart Discount & Totals */}
          <div className="space-y-3 pt-2 border-t border-slate-800/80">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs text-slate-400">Umumiy chegirma</span>
              <div className="flex items-center gap-1.5">
                <div className="flex p-0.5 bg-[#050A14] border border-slate-800 rounded-md">
                  <button
                    type="button"
                    onClick={() => setCartDiscountType('fixed')}
                    className={`px-2 py-1 text-[11px] rounded ${
                      cartDiscountType === 'fixed'
                        ? 'bg-slate-800 text-sky-300 font-semibold'
                        : 'text-slate-400'
                    }`}
                  >
                    so‘m
                  </button>
                  <button
                    type="button"
                    onClick={() => setCartDiscountType('percent')}
                    className={`px-2 py-1 text-[11px] rounded ${
                      cartDiscountType === 'percent'
                        ? 'bg-slate-800 text-sky-300 font-semibold'
                        : 'text-slate-400'
                    }`}
                  >
                    %
                  </button>
                </div>
                <input
                  type="number"
                  min={0}
                  value={cartDiscountValue || ''}
                  placeholder="0"
                  onChange={(e) => setCartDiscountValue(Math.max(0, Number(e.target.value) || 0))}
                  className="w-28 px-2.5 py-1.5 rounded-lg bg-[#050A14] border border-slate-700 font-mono text-xs text-right text-white focus:outline-none focus:border-sky-400"
                />
              </div>
            </div>

            <div className="space-y-1.5 text-sm">
              <div className="flex justify-between text-slate-400">
                <span>Oraliq summa</span>
                <span className="font-mono tabular-nums">{formatUZS(totals.subtotal)}</span>
              </div>
              {totals.totalDiscount > 0 && (
                <div className="flex justify-between text-amber-400">
                  <span>Chegirma</span>
                  <span className="font-mono tabular-nums">-{formatUZS(totals.totalDiscount)}</span>
                </div>
              )}
              <div className="flex justify-between items-baseline pt-2 border-t border-slate-800 text-white">
                <span className="font-semibold">Jami to‘lov</span>
                <span className="text-xl font-mono font-bold text-sky-400 tabular-nums">
                  {formatUZS(totals.totalAmount)}
                </span>
              </div>
            </div>

            <button
              type="button"
              disabled={cart.length === 0}
              onClick={openCheckoutModal}
              className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-sky-500 hover:bg-sky-400 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 font-bold text-sm flex items-center justify-center gap-2 transition-colors shadow-[0_0_24px_rgba(14,165,233,0.2)]"
            >
              <CreditCard className="w-4 h-4" />
              To‘lovni qabul qilish
            </button>
          </div>
        </div>
      </div>

      {/* Cancel Sale Confirmation Modal */}
      {confirmCancelOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="max-w-sm w-full bg-[#0B1221] border border-slate-700 rounded-2xl p-6 space-y-4">
            <h3 className="text-lg font-display font-bold text-white">
              Savdoni bekor qilasizmi?
            </h3>
            <p className="text-sm text-slate-300 leading-relaxed">
              Savatchadagi barcha {totalItemsInCart} dona mahsulot o‘chiriladi va joriy chek tozalanadi.
            </p>
            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setConfirmCancelOpen(false)}
                className="px-4 py-2 rounded-lg border border-slate-700 text-slate-300 hover:text-white text-sm font-medium"
              >
                Orqaga
              </button>
              <button
                type="button"
                onClick={clearCartConfirmed}
                className="px-4 py-2 rounded-lg bg-red-500 hover:bg-red-400 text-white text-sm font-semibold"
              >
                Ha, bekor qilish
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Checkout Payment Modal */}
      {checkoutOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="max-w-lg w-full bg-[#0B1221] border border-slate-700 rounded-2xl p-6 space-y-5 max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div>
                <h3 className="text-lg font-display font-bold text-white">To‘lovni rasmiylashtirish</h3>
                <p className="text-xs text-slate-400">
                  Jami summa: <span className="font-mono text-sky-400 font-semibold">{formatUZS(totals.totalAmount)}</span>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCheckoutOpen(false)}
                className="w-9 h-9 rounded-lg flex items-center justify-center text-slate-400 hover:text-white hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Payment method buttons */}
            <div className="space-y-2">
              <label className="text-xs font-medium text-slate-300">To‘lov usulini tanlang</label>
              <div className="grid grid-cols-2 gap-2">
                {(
                  [
                    ['cash', 'Naqd pul'],
                    ['card_recorded', 'Karta (terminal)'],
                    ['transfer_recorded', 'Bank o‘tkazmasi'],
                    ['mixed', 'Aralash (Naqd + Karta)'],
                  ] as Array<[PaymentMethod, string]>
                ).map(([method, label]) => (
                  <button
                    key={method}
                    type="button"
                    onClick={() => handleSelectPaymentMethod(method)}
                    className={`py-2.5 px-3 rounded-xl border text-xs font-semibold transition-colors ${
                      paymentMethod === method
                        ? 'bg-sky-500/15 border-sky-400 text-sky-300'
                        : 'bg-[#050A14] border-slate-800 text-slate-300 hover:border-slate-600'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            {/* Honest payment disclaimer */}
            <div className="p-3 rounded-lg bg-slate-900/90 border border-slate-800 text-xs text-slate-300 leading-relaxed">
              Eslatma: Karta va o‘tkazma usullari bank kartasidan avtomatik pul yechmaydi — ular tashqi POS terminal yoki bank o‘tkazmasi orqali qabul qilingan to‘lov sifatida qayd etiladi.
            </div>

            {/* Cash / Card inputs */}
            {(paymentMethod === 'cash' || paymentMethod === 'mixed') && (
              <div className="space-y-2">
                <label className="block text-xs font-medium text-slate-300">
                  Qabul qilingan naqd pul (UZS)
                </label>
                <input
                  type="number"
                  min={0}
                  value={cashPaid}
                  onChange={(e) => setCashPaid(Math.max(0, Number(e.target.value) || 0))}
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#050A14] border border-slate-700 font-mono text-base text-white focus:outline-none focus:border-sky-400"
                />
                {paymentMethod === 'cash' && (
                  <div className="flex flex-wrap gap-2 pt-1">
                    {[
                      totals.totalAmount,
                      Math.ceil(totals.totalAmount / 10000) * 10000,
                      totals.totalAmount + 50000,
                      totals.totalAmount + 100000,
                    ]
                      .filter((v, idx, arr) => arr.indexOf(v) === idx)
                      .map((preset) => (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => setCashPaid(preset)}
                          className="px-2.5 py-1 rounded-md bg-slate-800 hover:bg-slate-700 text-xs font-mono text-slate-200"
                        >
                          {formatUZS(preset)}
                        </button>
                      ))}
                  </div>
                )}
              </div>
            )}

            {paymentMethod === 'mixed' && (
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Karta orqali qayd etilgan summa (UZS)
                </label>
                <input
                  type="number"
                  min={0}
                  value={cardPaid}
                  onChange={(e) => setCardPaid(Math.max(0, Number(e.target.value) || 0))}
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#050A14] border border-slate-700 font-mono text-base text-white focus:outline-none focus:border-sky-400"
                />
              </div>
            )}

            {liveCheckoutCheck.changeAmount > 0 && (
              <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-between">
                <span className="text-sm font-medium text-emerald-300">Mijozga qaytim:</span>
                <span className="text-lg font-mono font-bold text-emerald-400">
                  {formatUZS(liveCheckoutCheck.changeAmount)}
                </span>
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Izoh (ixtiyoriy)
              </label>
              <input
                type="text"
                maxLength={300}
                value={saleNote}
                onChange={(e) => setSaleNote(e.target.value)}
                placeholder="Chek uchun qo‘shimcha izoh..."
                className="w-full px-3.5 py-2 rounded-lg bg-[#050A14] border border-slate-700 text-sm text-white focus:outline-none focus:border-sky-400"
              />
            </div>

            {checkoutError && (
              <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-xs text-red-300">
                {checkoutError}
              </div>
            )}

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                disabled={submitting}
                onClick={() => setCheckoutOpen(false)}
                className="px-4 py-2.5 rounded-lg border border-slate-700 text-slate-300 hover:text-white text-sm font-medium"
              >
                Bekor qilish
              </button>
              <button
                type="button"
                disabled={submitting || !liveCheckoutCheck.valid}
                onClick={() => void handleConfirmSale()}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-sky-500 hover:bg-sky-400 disabled:opacity-50 text-slate-950 font-bold text-sm transition-colors"
              >
                <CheckCircle2 className="w-4 h-4" />
                {submitting ? 'Saqlanmoqda...' : 'Savdoni tasdiqlash'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Printable Receipt Modal */}
      {completedReceipt && (
        <ReceiptModal
          sale={completedReceipt}
          store={store}
          onClose={() => setCompletedReceipt(null)}
        />
      )}
    </div>
  );
}
