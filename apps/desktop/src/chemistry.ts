// Loads the RDKit WebAssembly build.
import initRDKitModule from "@rdkit/rdkit";
import wasm from "@rdkit/rdkit/RDKit_minimal.wasm?url";
import type { RdKit } from "@notes/builders";

export const loadChemistry = (): Promise<RdKit> =>
  (initRDKitModule as unknown as (options: { locateFile(): string }) => Promise<RdKit>)({ locateFile: () => wasm });
