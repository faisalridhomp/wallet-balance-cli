import { test } from "node:test";
import assert from "node:assert/strict";
import {
  isAddress,
  parseHexQuantity,
  formatNative,
  buildBalanceRequest,
  fetchAllBalances,
} from "../src/index.js";

test("address shape validation", () => {
  assert.equal(isAddress("0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045"), true);
  assert.equal(isAddress("0x123"), false);
  assert.equal(isAddress("d8dA6BF26964aF9D7eEd9e03E53415D37aA96045"), false);
  assert.equal(isAddress("0xZZdA6BF26964aF9D7eEd9e03E53415D37aA96045"), false);
});

test("hex quantity parsing is BigInt-exact", () => {
  assert.equal(parseHexQuantity("0x0"), 0n);
  assert.equal(parseHexQuantity("0xde0b6b3a7640000"), 10n ** 18n); // 1 ether in wei
  assert.throws(() => parseHexQuantity("123"), TypeError);
  assert.throws(() => parseHexQuantity("0x"), TypeError);
  assert.throws(() => parseHexQuantity(undefined), TypeError);
});

test("wei formatting", () => {
  assert.equal(formatNative(0n), "0.0");
  assert.equal(formatNative(10n ** 18n), "1.0");
  assert.equal(formatNative(1234567890123456789n), "1.234567890123456789");
  assert.equal(formatNative(1n), "0.000000000000000001");
});

test("request body is a plain eth_getBalance call", () => {
  assert.deepEqual(buildBalanceRequest("0xabc"), {
    jsonrpc: "2.0",
    id: 1,
    method: "eth_getBalance",
    params: ["0xabc", "latest"],
  });
});

// Mocked RPC: no network in tests.
const mockFetch = (handler) => async (url, init) => handler(url, JSON.parse(init.body));

test("fetchAllBalances reports per-chain success and failure honestly", async () => {
  const chains = [
    { name: "good", symbol: "ETH", rpc: "https://good.example" },
    { name: "rpc-error", symbol: "ETH", rpc: "https://err.example" },
    { name: "down", symbol: "ETH", rpc: "https://down.example" },
  ];
  const fetchImpl = mockFetch(async (url) => {
    if (url.includes("good")) {
      return { ok: true, json: async () => ({ jsonrpc: "2.0", id: 1, result: "0xde0b6b3a7640000" }) };
    }
    if (url.includes("err")) {
      return { ok: true, json: async () => ({ jsonrpc: "2.0", id: 1, error: { code: -32000, message: "boom" } }) };
    }
    throw Object.assign(new Error("fetch failed"), { cause: { code: "ENOTFOUND" } });
  });
  const results = await fetchAllBalances(
    "0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045",
    chains,
    { fetchImpl },
  );
  assert.deepEqual(
    results.map((r) => [r.chain, r.ok]),
    [["good", true], ["rpc-error", false], ["down", false]],
  );
  assert.equal(results[0].formatted, "1.0");
  assert.match(results[1].error, /RPC error -32000: boom/);
  assert.match(results[2].error, /RPC unreachable \(ENOTFOUND\)/);
});

test("invalid address is rejected before any request", async () => {
  await assert.rejects(fetchAllBalances("0xnope", [], {}), TypeError);
});
