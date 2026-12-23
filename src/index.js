// Native-token balance of one address across several EVM chains,
// via eth_getBalance against public RPC endpoints. Each chain is
// queried independently: one dead RPC must not hide the others.

export const CHAINS = Object.freeze([
  { name: "ethereum", symbol: "ETH", rpc: "https://ethereum-rpc.publicnode.com" },
  { name: "bsc", symbol: "BNB", rpc: "https://bsc-dataseed.binance.org" },
  { name: "polygon", symbol: "POL", rpc: "https://polygon-bor-rpc.publicnode.com" },
  { name: "arbitrum", symbol: "ETH", rpc: "https://arbitrum-one-rpc.publicnode.com" },
  { name: "base", symbol: "ETH", rpc: "https://mainnet.base.org" },
  { name: "optimism", symbol: "ETH", rpc: "https://mainnet.optimism.io" },
]);

/** Shape check only — EIP-55 checksum casing is NOT verified. */
export function isAddress(value) {
  return typeof value === "string" && /^0x[0-9a-fA-F]{40}$/.test(value);
}

/** Parse an eth_getBalance hex quantity into wei (BigInt). */
export function parseHexQuantity(hex) {
  if (typeof hex !== "string" || !/^0x[0-9a-fA-F]+$/.test(hex)) {
    throw new TypeError(`invalid hex quantity: ${JSON.stringify(hex)}`);
  }
  return BigInt(hex);
}

/** Format wei as an 18-decimal native-token amount, zeros trimmed. */
export function formatNative(wei) {
  if (typeof wei !== "bigint") throw new TypeError("wei must be a BigInt");
  const sign = wei < 0n ? "-" : "";
  const digits = (wei < 0n ? -wei : wei).toString().padStart(19, "0");
  const whole = digits.slice(0, -18);
  const fraction = digits.slice(-18).replace(/0+$/, "");
  return sign + whole + (fraction ? `.${fraction}` : ".0");
}

export function buildBalanceRequest(address) {
  return {
    jsonrpc: "2.0",
    id: 1,
    method: "eth_getBalance",
    params: [address, "latest"],
  };
}

/**
 * Balance on one chain. `fetchImpl` is injectable for tests.
 * Returns { chain, symbol, wei, formatted } or throws with the
 * chain name attached — callers decide how to report it.
 */
export async function fetchBalance(chain, address, { fetchImpl = fetch, timeoutMs = 10000 } = {}) {
  let response;
  try {
    response = await fetchImpl(chain.rpc, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(buildBalanceRequest(address)),
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (err) {
    throw new Error(`${chain.name}: RPC unreachable (${err.cause?.code || err.message})`);
  }
  if (!response.ok) {
    throw new Error(`${chain.name}: RPC returned HTTP ${response.status}`);
  }
  const body = await response.json().catch(() => null);
  if (!body || typeof body !== "object") {
    throw new Error(`${chain.name}: RPC returned non-JSON`);
  }
  if (body.error) {
    throw new Error(`${chain.name}: RPC error ${body.error.code}: ${body.error.message}`);
  }
  const wei = parseHexQuantity(body.result);
  return { chain: chain.name, symbol: chain.symbol, wei, formatted: formatNative(wei) };
}

/**
 * All chains in parallel. Never rejects for a single chain:
 * each entry is { ok: true, ...balance } or { ok: false, chain, error }.
 */
export async function fetchAllBalances(address, chains = CHAINS, options = {}) {
  if (!isAddress(address)) {
    throw new TypeError(`invalid address: ${JSON.stringify(address)}`);
  }
  return Promise.all(
    chains.map(async (chain) => {
      try {
        return { ok: true, ...(await fetchBalance(chain, address, options)) };
      } catch (err) {
        return { ok: false, chain: chain.name, symbol: chain.symbol, error: err.message };
      }
    }),
  );
}
