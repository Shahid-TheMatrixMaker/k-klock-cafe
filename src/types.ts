export type Language = 'en' | 'bn';

export type MenuCategory =
  | 'Soups'
  | 'Appetizers & Snacks'
  | 'Salads'
  | 'Breakfast'
  | 'Pasta'
  | 'Rice Bowls'
  | 'Chicken & Mains'
  | 'Seafood'
  | 'Desserts'
  | 'Coffee'
  | 'Mocktails'
  | 'Coffee & Beverages';

export type MealPeriod = 'all_day' | 'breakfast' | 'lunch_afternoon' | 'dinner';

export interface MenuOption {
  name: string;
  priceDelta: number;
}

export interface MenuItem {
  id: string;
  name: string;
  nameBn?: string;
  category: MenuCategory;
  description?: string;
  descriptionBn?: string;
  price: number;
  priceLabel?: string;
  orderable?: boolean;
  imageUrl?: string;
  soldOut: boolean;
  popular: boolean;
  mealPeriod: MealPeriod;
  options?: MenuOption[];
  sortOrder?: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface DeliveryArea {
  id: string;
  name: string;
  nameBn?: string;
  fee: number;
}

export type MobileWalletAccountType = 'merchant' | 'personal' | 'agent';

export interface MobileWalletConfig {
  enabled: boolean;
  number: string;
  accountType: MobileWalletAccountType;
}

export interface BankTransferConfig {
  enabled: boolean;
  accountName: string;
  accountNumber: string;
  bankName: string;
  branchName: string;
}

export interface CafeConfig {
  cafeName: string;
  address: string;
  addressConfirmed: boolean;
  phone: string;
  facebookUrl: string;
  hoursConfirmed: boolean;
  openingTime: string;
  closingTime: string;
  hoursNote: string;
  holidayClosed: boolean;
  holidayMessage: string;
  onlineOrderingEnabled: boolean;
  deliveryAreas: DeliveryArea[];
  bkash: MobileWalletConfig;
  nagad: MobileWalletConfig;
  bank: BankTransferConfig;
  codEnabled: boolean;
  updatedAt?: unknown;
}

export type OrderType = 'dine_in' | 'pickup' | 'delivery';
export type PaymentMethod = 'bkash' | 'nagad' | 'bank' | 'pay_at_counter_cod';
export type PaymentStatus = 'unpaid' | 'payment_checking' | 'verified' | 'rejected' | 'cash_received';
export type OrderStatus =
  | 'placed'
  | 'payment_checking'
  | 'confirmed'
  | 'preparing'
  | 'ready'
  | 'completed'
  | 'cancelled';

export interface CartItem {
  key: string;
  menuItemId: string;
  name: string;
  nameBn?: string;
  imageUrl?: string;
  unitPrice: number;
  quantity: number;
  selectedOption?: string;
  optionPriceDelta: number;
}

export interface OrderLineItem {
  menuItemId: string;
  name: string;
  unitPrice: number;
  quantity: number;
  selectedOption?: string;
  lineTotal: number;
}

export interface OrderRecord {
  id: string;
  orderCode: string;
  trackingToken: string;
  customerName: string;
  customerPhone: string;
  orderType: OrderType;
  tableNumber?: string;
  pickupTime?: string;
  deliveryAreaId?: string;
  deliveryAreaName?: string;
  deliveryAddress?: string;
  note?: string;
  items: OrderLineItem[];
  subtotal: number;
  vatAmount: number;
  deliveryFee: number;
  total: number;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  senderNumber?: string;
  transactionId?: string;
  orderStatus: OrderStatus;
  serverComputed: boolean;
  createdAt: unknown;
  updatedAt: unknown;
}

export interface OrderTrackingRecord {
  orderId: string;
  orderCode: string;
  orderType: OrderType;
  tableNumber?: string;
  pickupTime?: string;
  deliveryAreaName?: string;
  items: OrderLineItem[];
  subtotal: number;
  vatAmount: number;
  deliveryFee: number;
  total: number;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  orderStatus: OrderStatus;
  createdAt: unknown;
  updatedAt: unknown;
}

export type ReservationStatus = 'pending' | 'confirmed' | 'declined' | 'cancelled';

export interface ReservationRecord {
  id: string;
  customerName: string;
  customerPhone: string;
  partySize: number;
  date: string;
  time: string;
  note?: string;
  status: ReservationStatus;
  createdAt: unknown;
  updatedAt: unknown;
}

export interface StaffUser {
  id: string;
  email: string;
  displayName: string;
  role: 'owner' | 'staff';
  active: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}
