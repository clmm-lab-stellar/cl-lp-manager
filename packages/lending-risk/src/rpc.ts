// SPDX-License-Identifier: Apache-2.0
// Soroban RPC reads: contract calls by simulation (never submitted) and ledger-entry reads.
// The transaction built for simulation has sequence 0, fee 100, no time bound and no signature,
// so it is byte-identical between runs (stable fixture keys) and could not be submitted anyway.
import {
  Account,
  Address,
  Networks,
  Operation,
  TransactionBuilder,
  TimeoutInfinite,
  scValToNative,
  xdr,
  contract as contract_,
} from "@stellar/stellar-sdk";
import type { Fetcher } from "./http.ts";

/** Any funded account works as a simulation source; this one is not ours and holds no keys of ours. */
export const SIM_SOURCE = "GDLMOS3LF2CRRFCWDJ6TX3YIEYBBTZGAF3BSSEXOXFZWYHSCOHT6DRFX";

export const DEFAULT_RPC_URLS = [
  "https://mainnet.sorobanrpc.com",
  "https://soroban-rpc.mainnet.stellar.gateway.fm",
  "https://rpc.lightsail.network",
] as const;

export class SimulationFailed extends Error {
  readonly contract: string;
  readonly fn: string;
  constructor(contract: string, fn: string, detail: string) {
    super(`${contract}.${fn}: ${String(detail).slice(0, 240)}`);
    this.contract = contract;
    this.fn = fn;
  }
}

export interface ContractInstance {
  wasmHash: string | null;
  /** Instance storage decoded to native values; keys rendered as strings. */
  storage: Record<string, unknown>;
  lastModifiedLedger: number;
}

export class SorobanReader {
  private readonly fetcher: Fetcher;
  private readonly urls: readonly string[];
  latestLedger = 0;

  constructor(fetcher: Fetcher, urls: readonly string[] = DEFAULT_RPC_URLS) {
    this.fetcher = fetcher;
    this.urls = urls;
  }

  /** Simulate `contract.fn(args)` and return the decoded return value. Throws SimulationFailed. */
  async call(contract: string, fn: string, args: xdr.ScVal[] = []): Promise<unknown> {
    const tx = new TransactionBuilder(new Account(SIM_SOURCE, "0"), {
      fee: "100",
      networkPassphrase: Networks.PUBLIC,
    })
      .addOperation(Operation.invokeContractFunction({ contract, function: fn, args }))
      .setTimeout(TimeoutInfinite)
      .build();
    const res = (await this.fetcher.postJsonRpc(this.urls, "simulateTransaction", {
      transaction: tx.toXDR(),
    })) as { error?: string; results?: { xdr: string }[]; latestLedger?: number };
    if (res.latestLedger && res.latestLedger > this.latestLedger) this.latestLedger = res.latestLedger;
    if (res.error !== undefined && res.error !== null) throw new SimulationFailed(contract, fn, String(res.error));
    const first = res.results?.[0];
    if (!first) throw new SimulationFailed(contract, fn, "no result");
    return scValToNative(xdr.ScVal.fromXDR(first.xdr, "base64"));
  }

  /** Like call() but returns undefined when the function does not exist or traps. */
  async tryCall(contract: string, fn: string, args: xdr.ScVal[] = []): Promise<unknown> {
    try {
      return await this.call(contract, fn, args);
    } catch (e) {
      if (e instanceof SimulationFailed) return undefined;
      throw e;
    }
  }

  async getLedgerEntries(keys: xdr.LedgerKey[]): Promise<{ xdr: string; lastModifiedLedgerSeq: number; key: string }[]> {
    const res = (await this.fetcher.postJsonRpc(this.urls, "getLedgerEntries", {
      keys: keys.map((k) => k.toXDR("base64")),
    })) as { entries?: { xdr: string; lastModifiedLedgerSeq: number; key: string }[]; latestLedger?: number };
    if (res.latestLedger && res.latestLedger > this.latestLedger) this.latestLedger = res.latestLedger;
    return res.entries ?? [];
  }

  /** Read a contract's instance entry: executable wasm hash and instance storage. */
  async instance(contract: string): Promise<ContractInstance | null> {
    const key = xdr.LedgerKey.contractData(
      new xdr.LedgerKeyContractData({
        contract: new Address(contract).toScAddress(),
        key: xdr.ScVal.scvLedgerKeyContractInstance(),
        durability: xdr.ContractDataDurability.fromName("persistent"),
      }),
    );
    const [entry] = await this.getLedgerEntries([key]);
    if (!entry) return null;
    const data = decodeEntry(entry.xdr).contractData;
    const inst = data?.val?.instance;
    if (!inst) return null;
    const exe = inst.executable;
    const wasmHash = exe.type === "contractExecutableWasm" && exe.wasmHash ? hex(exe.wasmHash) : null;
    const storage: Record<string, unknown> = {};
    for (const e of inst.storage ?? []) {
      storage[renderKey(e.key)] = scValToNative(e.val);
    }
    return { wasmHash, storage, lastModifiedLedger: entry.lastModifiedLedgerSeq };
  }

  /**
   * Exported function names from the contract's own wasm spec (`contractspecv0`). Read once per
   * wasm hash. Returns null for Stellar Asset Contracts (no wasm) or when the code entry is archived.
   */
  async functions(contract: string): Promise<{ wasmHash: string; functions: string[] } | null> {
    const inst = await this.instance(contract);
    if (!inst?.wasmHash) return null;
    const cached = this.specCache.get(inst.wasmHash);
    if (cached) return { wasmHash: inst.wasmHash, functions: cached };
    const key = xdr.LedgerKey.contractCode(
      new xdr.LedgerKeyContractCode({ hash: Buffer.from(inst.wasmHash, "hex") }),
    );
    const [entry] = await this.getLedgerEntries([key]);
    if (!entry) return null;
    const code = decodeEntry(entry.xdr).contractCode?.code;
    if (!code) return null;
    const spec = contract_.Spec.fromWasm(Buffer.from(code));
    const fns = spec.funcs().map((f) => String((f as unknown as { name: unknown }).name instanceof Function ? (f as unknown as { name: () => unknown }).name() : (f as unknown as { name: unknown }).name)).sort();
    this.specCache.set(inst.wasmHash, fns);
    return { wasmHash: inst.wasmHash, functions: fns };
  }

  private readonly specCache = new Map<string, string[]>();

  /** Read a persistent contract-data entry by key; returns native value + last-modified ledger. */
  async persistent(contract: string, key: xdr.ScVal): Promise<{ value: unknown; lastModifiedLedger: number } | null> {
    const lk = xdr.LedgerKey.contractData(
      new xdr.LedgerKeyContractData({
        contract: new Address(contract).toScAddress(),
        key,
        durability: xdr.ContractDataDurability.fromName("persistent"),
      }),
    );
    const [entry] = await this.getLedgerEntries([lk]);
    if (!entry) return null;
    const data = decodeEntry(entry.xdr).contractData;
    if (!data) return null;
    return { value: scValToNative(data.val), lastModifiedLedger: entry.lastModifiedLedgerSeq };
  }
}

// stellar-sdk 17.4 decodes XDR unions to plain objects ({type, <arm>: value}); these are the
// fields this module reads. Hash typedefs may arrive wrapped as {value: bytes}.
interface DecodedEntry {
  contractData?: {
    val: xdr.ScVal & {
      instance?: {
        executable: { type: string; wasmHash?: Uint8Array | { value: Uint8Array } };
        storage?: { key: xdr.ScVal; val: xdr.ScVal }[];
      };
    };
  };
  contractCode?: { code: Uint8Array };
}

function decodeEntry(b64: string): DecodedEntry {
  return xdr.LedgerEntryData.fromXDR(b64, "base64") as unknown as DecodedEntry;
}

function hex(h: Uint8Array | { value: Uint8Array }): string {
  const bytes = h instanceof Uint8Array ? h : h.value;
  return Buffer.from(bytes).toString("hex");
}

function renderKey(k: xdr.ScVal): string {
  const v = scValToNative(k);
  if (typeof v === "string") return v;
  if (Array.isArray(v)) return v.map((x) => String(x)).join(":");
  return JSON.stringify(v, (_k, x) => (typeof x === "bigint" ? x.toString() : x));
}

export function addr(a: string): xdr.ScVal {
  return new Address(a).toScVal();
}

/** SEP-40 `Asset::Stellar(address)` as an ScVal. */
export function sep40Stellar(a: string): xdr.ScVal {
  return xdr.ScVal.scvVec([xdr.ScVal.scvSymbol("Stellar"), new Address(a).toScVal()]);
}
