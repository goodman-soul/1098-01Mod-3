import { readJSON, writeJSON } from "./store.js";

const ORDER_KEY = "aurora_orders_v1";

function normalize(list) {
  if (!Array.isArray(list)) return [];
  return list
    .map((o) => ({
      id: String(o?.id || ""),
      createdAt: Number(o?.createdAt || Date.now()),
      status: String(o?.status || "待发货"),
      payable: Number(o?.payable || 0),
      receiver: String(o?.receiver || ""),
      phone: String(o?.phone || ""),
      address: String(o?.address || ""),
      deliveryMethod: String(o?.deliveryMethod || "express"),
      storeId: String(o?.storeId || ""),
      storeName: String(o?.storeName || ""),
      pickupCode: String(o?.pickupCode || ""),
      storeReview: o?.storeReview || null,
      items: Array.isArray(o?.items) ? o.items : []
    }))
    .filter((o) => o.id);
}

export function getOrders() {
  return normalize(readJSON(ORDER_KEY, []));
}

export function saveOrders(list) {
  writeJSON(ORDER_KEY, normalize(list));
}

export function createOrder({ payable, receiver, phone, address, items, deliveryMethod = "express", storeId = "", storeName = "", pickupCode = "" }) {
  const orders = getOrders();
  const now = Date.now();
  const id = `A${now}`;
  const order = {
    id,
    createdAt: now,
    status: deliveryMethod === "pickup" ? "待取货" : "待发货",
    payable: Number(payable || 0),
    receiver: String(receiver || ""),
    phone: String(phone || ""),
    address: String(address || ""),
    deliveryMethod: String(deliveryMethod || "express"),
    storeId: String(storeId || ""),
    storeName: String(storeName || ""),
    pickupCode: String(pickupCode || ""),
    storeReview: null,
    items: Array.isArray(items) ? items : []
  };
  saveOrders([order, ...orders]);
  return order;
}

export function updateOrderReview(orderId, review) {
  const orders = getOrders();
  const idx = orders.findIndex((o) => o.id === orderId);
  if (idx < 0) return null;
  orders[idx].storeReview = review;
  saveOrders(orders);
  return orders[idx];
}
