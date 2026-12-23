# wallet-balance-cli

Native-token balance of one address across six EVM chains, via
`eth_getBalance` against public RPC endpoints. **Zero dependencies**,
Node.js >= 18.

Each chain is queried independently and in parallel: a dead RPC shows
as an `ERROR` line for that chain instead of hiding the rest, and the
exit code is 1 if any chain failed.

## Usage

```console
$ node src/cli.js 0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045
ethereum   5.992177369643463469 ETH  (5992177369643463469 wei)
bsc        0.174742724573247774 BNB  (174742724573247774 wei)
polygon    593.349490011425417075 POL  (593349490011425417075 wei)
arbitrum   0.159412306977852921 ETH  (159412306977852921 wei)
base       3.129408190364306792 ETH  (3129408190364306792 wei)
optimism   0.181079591876347535 ETH  (181079591876347535 wei)
```

Real output, 2026-12-23, for the public vitalik.eth address. Balances
change constantly; yours will differ.

Options: `--chains ethereum,bsc` to subset, `--rpc <chain>=<url>` to
override an endpoint, `--timeout <ms>` (default 10000).

Chains/endpoints: Ethereum, Polygon, Arbitrum (publicnode), BSC
(bsc-dataseed), Base (mainnet.base.org), Optimism (mainnet.optimism.io).

As a library:

```js
import { fetchAllBalances } from "./src/index.js";

const results = await fetchAllBalances("0xd8dA…6045");
// [{ ok: true, chain: "ethereum", symbol: "ETH", wei: 5992…n, formatted: "5.992…" },
//  { ok: false, chain: "bsc", error: "bsc: RPC unreachable (ENOTFOUND)" }, …]
```

## Test

```console
$ npm test        # node --test, 6 tests, mocked RPC — no network
```

Covers address shape, hex-quantity parsing, wei formatting, the exact
request body, and per-chain success / RPC-error / unreachable handling.

## Limitations

- Native token only — no ERC-20 balances, no USD pricing.
- Address validation is shape-only (`0x` + 40 hex); EIP-55 checksum
  casing is not verified.
- Public RPCs are rate-limited and can lie or lag; for anything
  serious, point `--rpc` at your own node.

## License

MIT
