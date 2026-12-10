export type Role = "cashier" | "manager" | "admin" | "barista";
export type Size = "S" | "M" | "L";
export type Channel = "counter" | "grabfood" | "shopeefood";
export type BarStatus = "pending" | "done";

export interface User {
  id: number;
  username: string;
  fullName: string;
  role: Role;
}

export interface Category {
  id: number;
  name: string;
  sortOrder: number;
}

export interface Product {
  id: number;
  name: string;
  basePrice: number;
  isAvailable: boolean;
  imageUrl: string | null;
  categoryId: number;
  categoryName: string;
  updatedAt: string;
}

export type Surcharges = Record<Size, number>;

export interface OrderItem {
  productName: string;
  size: Size;
  qty: number;
  unitPrice: number;
  lineTotal: number;
}

export interface Order {
  id: number;
  code: string;
  channel: Channel;
  counterNo: number;
  total: number;
  barStatus: BarStatus;
  createdAt: string;
  cashierName: string;
  items: OrderItem[];
}

export interface OrderRow {
  id: number;
  code: string;
  createdAt: string;
  channel: Channel;
  cashierName: string;
  cups: number;
  total: number;
  barStatus: BarStatus;
}

export interface BarTicket {
  id: number;
  code: string;
  channel: Channel;
  createdAt: string;
  barDoneAt: string | null;
  items: { productName: string; size: Size; qty: number }[];
}

export interface Kpis {
  orders: number;
  revenue: number;
  avgOrder: number;
  cups: number;
  sizeLPct: number;
}

export interface ReportSummary {
  current: Kpis;
  previous: Kpis;
  byHour: { hour: number; orders: number; revenue: number }[];
  byChannel: { channel: Channel; orders: number; revenue: number }[];
  topProducts: { productName: string; cups: number }[];
}

export interface PriceChange {
  oldPrice: number;
  newPrice: number;
  changedAt: string;
  changedBy: string | null;
}
