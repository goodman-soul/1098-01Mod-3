import { PRODUCTS } from "./product-data.js";

export const STORES = [
  { id: "s01", name: "Aurora 旗舰店·南京东路", city: "上海", district: "黄浦区", address: "南京东路 800 号 1F", phone: "021-6300-1001", hours: "10:00-22:00", fittingRoom: true, distance: 1.2 },
  { id: "s02", name: "Aurora 徐家汇店", city: "上海", district: "徐汇区", address: "漕溪北路 88 号 B1", phone: "021-6300-1002", hours: "10:00-21:30", fittingRoom: true, distance: 3.5 },
  { id: "s03", name: "Aurora 五角场店", city: "上海", district: "杨浦区", address: "淞沪路 77 号 2F", phone: "021-6300-1003", hours: "10:00-21:00", fittingRoom: false, distance: 6.8 },
  { id: "s04", name: "Aurora 王府井店", city: "北京", district: "东城区", address: "王府井大街 255 号 1F", phone: "010-8500-2001", hours: "10:00-22:00", fittingRoom: true, distance: 2.0 },
  { id: "s05", name: "Aurora 三里屯店", city: "北京", district: "朝阳区", address: "三里屯路 19 号 1F", phone: "010-8500-2002", hours: "10:00-22:00", fittingRoom: true, distance: 4.2 },
  { id: "s06", name: "Aurora 西湖店", city: "杭州", district: "上城区", address: "延安路 258 号 2F", phone: "0571-8800-3001", hours: "10:00-21:30", fittingRoom: true, distance: 1.8 },
  { id: "s07", name: "Aurora 天河城店", city: "广州", district: "天河区", address: "天河路 208 号 B1", phone: "020-8800-4001", hours: "10:00-22:00", fittingRoom: false, distance: 3.1 },
  { id: "s08", name: "Aurora 春熙路店", city: "成都", district: "锦江区", address: "春熙路 52 号 1F", phone: "028-8800-5001", hours: "10:00-21:30", fittingRoom: true, distance: 2.5 },
];

const FITTING_CATEGORIES = new Set(["服饰", "运动"]);

function seedRandom(id) {
  let h = 0;
  for (let i = 0; i < id.length; i++) {
    h = ((h << 5) - h + id.charCodeAt(i)) | 0;
  }
  return Math.abs(h);
}

function storeInventory(productId, storeId) {
  const h = seedRandom(productId + storeId);
  if (h % 7 === 0) return 0;
  if (h % 5 === 0) return Math.max(1, h % 4);
  return Math.max(2, h % 18);
}

function pickupReadyHours(productId, storeId) {
  const inv = storeInventory(productId, storeId);
  if (inv === 0) return null;
  const h = seedRandom(storeId + productId);
  if (h % 3 === 0) return 1;
  if (h % 4 === 0) return 2;
  return 4;
}

export function getStoreById(id) {
  return STORES.find((s) => s.id === id) || null;
}

export function getStoresByCity(city) {
  return STORES.filter((s) => s.city === city).sort((a, b) => a.distance - b.distance);
}

export function getStoreStock(productId, storeId) {
  return storeInventory(productId, storeId);
}

export function getStorePickupTime(productId, storeId) {
  const hours = pickupReadyHours(productId, storeId);
  if (hours === null) return null;
  if (hours <= 1) return "约 1 小时后可取";
  return `约 ${hours} 小时后可取`;
}

export function storeSupportsFitting(storeId) {
  const store = getStoreById(storeId);
  return store ? store.fittingRoom : false;
}

export function productSupportsFitting(productId) {
  const p = PRODUCTS.find((x) => x.id === productId);
  return p ? FITTING_CATEGORIES.has(p.category) : false;
}

export function getNearbyStoresForProduct(productId, city) {
  const stores = getStoresByCity(city);
  return stores.map((s) => {
    const stock = getStoreStock(productId, s.id);
    const pickupTime = getStorePickupTime(productId, s.id);
    const canFitting = s.fittingRoom && productSupportsFitting(productId);
    return { ...s, stock, pickupTime, canFitting };
  });
}

export function checkCartPickupAvailability(cartItems, storeId) {
  const unavailable = [];
  const available = [];
  for (const item of cartItems) {
    const stock = getStoreStock(item.id, storeId);
    if (stock < item.qty) {
      unavailable.push({ id: item.id, qty: item.qty, stock });
    } else {
      available.push(item);
    }
  }
  return { available, unavailable };
}

export function generatePickupCode() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "";
  for (let i = 0; i < 6; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return code;
}
