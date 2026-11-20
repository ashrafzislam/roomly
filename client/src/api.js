// Small helper for calling the Express API
export async function api(path, { method = 'GET', body } = {}) {
  const token = localStorage.getItem('token');
  const res = await fetch(`/api${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.message || 'Something went wrong');
  return data;
}

export const taka = (n) => `৳${Number(n || 0).toLocaleString('en-BD')}`;

// Shop settings from server/.env (delivery charges, bKash/Nagad numbers). Loaded once and cached.
const SHOP_DEFAULTS = { deliveryDhaka: 70, deliveryOutside: 130, bkash: '01XXXXXXXXX', nagad: '01XXXXXXXXX' };
let shopPromise;
export function getShop() {
  shopPromise ??= api('/shop').catch(() => {
    shopPromise = undefined; // try again next time
    return SHOP_DEFAULTS;
  });
  return shopPromise;
}
export { SHOP_DEFAULTS };
