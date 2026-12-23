// The only file that knows about RDKit (SPEC 3): SMILES in, atoms with coordinates and bonds out.

export interface Atom { element: string; x: number; y: number; charge: number; hydrogens: number }
export interface Bond { a: number; b: number; order: number; stereo: "" | "wedge" | "hash" }
/** Coordinates are in bond lengths, y downwards. */
export interface Structure { atoms: Atom[]; bonds: Bond[]; rings: number[][] }

interface RdMol {
  set_new_coords(useCoordGen?: boolean): boolean;
  get_molblock(): string;
  get_json(): string;
  add_hs(): string;
  delete(): void;
}
export interface RdKit { get_mol(input: string, details?: string): RdMol | null }

let rdkit: RdKit | null = null;
export const setChemistry = (engine: RdKit) => (rdkit = engine);

export function readStructure(smiles: string, explicitHydrogens = false): Structure {
  if (!rdkit) throw new Error("The chemistry library is not loaded");
  let mol = smiles.trim() ? rdkit.get_mol(smiles) : null;
  if (!mol) throw new Error(`"${smiles}" is not a SMILES the chemistry library can read`);
  try {
    if (explicitHydrogens) {
      const all = rdkit.get_mol(mol.add_hs(), JSON.stringify({ removeHs: false }))!;
      mol.delete();
      mol = all;
    }
    mol.set_new_coords(true);
    const block = mol.get_molblock().split("\n");
    const json = JSON.parse(mol.get_json()) as {
      defaults: { atom: { impHs: number; chg: number } };
      molecules: { atoms: { impHs?: number; chg?: number }[]; extensions?: { atomRings?: number[][] }[] }[];
    };
    const [atomCount, bondCount] = [0, 3].map((i) => Number(block[3]!.slice(i, i + 3)));
    const own = json.molecules[0]!.atoms;
    const atoms = block.slice(4, 4 + atomCount!).map((line, i): Atom => ({
      element: line.slice(31, 34).trim(),
      x: Number(line.slice(0, 10)),
      y: -Number(line.slice(10, 20)),
      charge: own[i]!.chg ?? json.defaults.atom.chg,
      hydrogens: own[i]!.impHs ?? json.defaults.atom.impHs,
    }));
    const bonds = block.slice(4 + atomCount!, 4 + atomCount! + bondCount!).map((line): Bond => {
      const [a, b, order, stereo] = [0, 3, 6, 9].map((i) => Number(line.slice(i, i + 3)));
      return { a: a! - 1, b: b! - 1, order: order!, stereo: stereo === 1 ? "wedge" : stereo === 6 ? "hash" : "" };
    });
    return { atoms, bonds, rings: json.molecules[0]!.extensions?.find((e) => e.atomRings)?.atomRings ?? [] };
  } finally {
    mol.delete();
  }
}
