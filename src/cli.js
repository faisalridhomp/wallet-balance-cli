#!/usr/bin/env node
// Usage: node src/cli.js <0x-address> [--chains ethereum,bsc] [--rpc name=url] [--timeout ms]
import { CHAINS, fetchAllBalances, isAddress } from "./index.js";

const args = process.argv.slice(2);
const address = args.find((a) => !a.startsWith("--"));
if (!address || address === "--help" || args.includes("--help")) {
  console.error("usage: wallet-balance-cli <0x-address> [--chains ethereum,bsc,polygon,arbitrum,base,optimism]");
  console.error("       [--rpc <chain>=<url>] [--timeout <ms>]");
  process.exit(args.includes("--help") ? 0 : 1);
}
if (!isAddress(address)) {
  console.error(`error: invalid address "${address}" (want 0x + 40 hex chars)`);
  process.exit(1);
}

let chains = CHAINS.map((c) => ({ ...c }));
const chainsArg = args[args.indexOf("--chains") + 1];
if (args.includes("--chains")) {
  const wanted = chainsArg.split(",").map((s) => s.trim().toLowerCase());
  const unknown = wanted.filter((w) => !chains.some((c) => c.name === w));
  if (unknown.length) {
    console.error(`error: unknown chain(s): ${unknown.join(", ")} (known: ${chains.map((c) => c.name).join(", ")})`);
    process.exit(1);
  }
  chains = chains.filter((c) => wanted.includes(c.name));
}
for (let i = 0; i < args.length; i++) {
  if (args[i] === "--rpc" && args[i + 1]?.includes("=")) {
    const [name, url] = args[i + 1].split(/=(.*)/s).slice(0, 2);
    const chain = chains.find((c) => c.name === name);
    if (chain) chain.rpc = url;
  }
}
const timeoutMs = args.includes("--timeout") ? Number(args[args.indexOf("--timeout") + 1]) : 10000;

const results = await fetchAllBalances(address, chains, { timeoutMs });
let failures = 0;
for (const r of results) {
  if (r.ok) {
    console.log(`${r.chain.padEnd(10)} ${r.formatted} ${r.symbol}  (${r.wei} wei)`);
  } else {
    failures++;
    console.log(`${r.chain.padEnd(10)} ERROR: ${r.error}`);
  }
}
process.exit(failures ? 1 : 0);
