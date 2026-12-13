/**
 * Molekülbibliothek: kuratierter Katalog schulrelevanter Strukturen mit Herkunftsangaben.
 * Die Dateien liegen unter public/molecules/ und werden relativ zur Seite geladen.
 * Herkunft, Lizenz und Prüfsummen: docs/MOLEKUELDATEN.md
 */
import SMALL from './small-molecules.json';

export type CatalogCategory = 'anorganisch' | 'organisch' | 'stereochemie' | 'biochemie' | 'makromolekuele';

export const CATEGORY_LABEL: Record<CatalogCategory, string> = {
  anorganisch: 'Anorganisch',
  organisch: 'Organisch',
  stereochemie: 'Stereochemie',
  biochemie: 'Biochemie',
  makromolekuele: 'Proteine und Nukleinsäuren',
};

export interface CatalogEntry {
  id: string;
  name: string;
  category: CatalogCategory;
  file: string;
  /** Summenformel in Schulschreibweise (Ziffern werden tiefgestellt angezeigt) */
  formula?: string;
  note: string;
  /** Herkunft der Koordinaten */
  coordinates: string;
  /** Datenbankverweis (Identität) */
  reference: string;
  license: string;
  /** Hinweis zu Stereochemie bzw. biologischer Einheit */
  stereo?: string;
  assembly?: string;
  keywords: string[];
}

interface SmallSpec {
  id: string; name: string; category: CatalogCategory; smiles: string; formula: string; displayFormula: string;
  cip: string[]; pubchemCid: number; note: string; experimental?: { source: string };
}

const smallEntries: CatalogEntry[] = (SMALL as SmallSpec[]).map((s) => ({
  id: s.id,
  name: s.name,
  category: s.category,
  file: `molecules/${s.id}.sdf`,
  formula: s.displayFormula,
  note: s.note,
  coordinates: s.experimental
    ? 'Experimentelle Gasphasengeometrie (NIST CCCBDB)'
    : 'Berechnet aus isomerischem SMILES (RDKit ETKDGv3, Kraftfeld MMFF94)',
  reference: `PubChem CID ${s.pubchemCid}`,
  license: 'Koordinaten: CC0 1.0 (SiVex)',
  stereo: s.cip.length ? `CIP: ${s.cip.join(', ')}` : undefined,
  keywords: [s.name, s.displayFormula, s.smiles],
}));

const PDB_LICENSE = 'wwPDB, CC0 1.0';
const macroEntries: CatalogEntry[] = [
  { id: 'haemoglobin', name: 'Hämoglobin (Desoxy-Form)', category: 'makromolekuele', file: 'molecules/4hhb.cif', note: 'Tetramer aus zwei α- und zwei β-Ketten mit vier Häm-Gruppen; Sauerstofftransport im Blut. Eine einzelne Kette zeigt die Globin-Faltung, die auch Myoglobin hat.', coordinates: 'Röntgenstrukturanalyse, 1,74 Å (Fermi et al. 1984)', reference: 'PDB 4HHB', license: PDB_LICENSE, assembly: 'Biologische Einheit (Tetramer) = asymmetrische Einheit', keywords: ['Hämoglobin', 'Haemoglobin', 'Globin', 'Häm', '4HHB', 'Protein', 'Blut'] },
  { id: 'myoglobin', name: 'Myoglobin (Oxy-Form)', category: 'makromolekuele', file: 'molecules/1a6m.cif', note: 'Sauerstoffspeicher im Muskel (Pottwal): eine Kette mit einer Häm-Gruppe, an deren Eisen-Ion ein O₂-Molekül gebunden ist. Die Faltung gleicht einer einzelnen Hämoglobin-Kette.', coordinates: 'Röntgenstrukturanalyse, 1,0 Å (Vojtěchovský et al. 1999)', reference: 'PDB 1A6M', license: PDB_LICENSE, assembly: 'Monomer', keywords: ['Myoglobin', 'Globin', 'Häm', '1A6M', 'Protein', 'Muskel', 'Sauerstoff'] },
  { id: 'lysozym', name: 'Lysozym (Hühnereiweiß)', category: 'makromolekuele', file: 'molecules/1aki.cif', note: 'Enzym, das Zellwände von Bakterien spaltet; vier Disulfidbrücken.', coordinates: 'Röntgenstrukturanalyse, 1,5 Å (Artymiuk et al. 1981, Neubearbeitung)', reference: 'PDB 1AKI', license: PDB_LICENSE, assembly: 'Monomer', keywords: ['Lysozym', 'Enzym', '1AKI', 'Protein'] },
  { id: 'ubiquitin', name: 'Ubiquitin', category: 'makromolekuele', file: 'molecules/1ubq.cif', note: 'Kleines, sehr häufiges Protein mit α-Helix und β-Faltblatt; markiert Proteine für den Abbau.', coordinates: 'Röntgenstrukturanalyse, 1,8 Å (Vijay-Kumar et al. 1987)', reference: 'PDB 1UBQ', license: PDB_LICENSE, assembly: 'Monomer', keywords: ['Ubiquitin', '1UBQ', 'Protein', 'Helix', 'Faltblatt'] },
  { id: 'crambin', name: 'Crambin', category: 'makromolekuele', file: 'molecules/1crn.cif', note: 'Sehr kleines Pflanzenprotein (46 Aminosäuren); gut geeignet zum Erkunden von Helix und Faltblatt.', coordinates: 'Röntgenstrukturanalyse, 1,5 Å (Teeter & Hendrickson 1984)', reference: 'PDB 1CRN', license: PDB_LICENSE, assembly: 'Monomer', keywords: ['Crambin', '1CRN', 'Protein'] },
  { id: 'gfp', name: 'Grün fluoreszierendes Protein (GFP)', category: 'makromolekuele', file: 'molecules/1ema.cif', note: 'β-Fass mit dem Chromophor im Inneren; Leuchtmarker der Biologie.', coordinates: 'Röntgenstrukturanalyse, 1,9 Å (Ormö et al. 1996)', reference: 'PDB 1EMA', license: PDB_LICENSE, assembly: 'Monomer', keywords: ['GFP', 'Fluoreszenz', '1EMA', 'Protein', 'Fass'] },
  { id: 'b-dna', name: 'B-DNA (Doppelhelix)', category: 'makromolekuele', file: 'molecules/1bna.cif', note: 'DNA-Dodecamer CGCGAATTCGCG: zwei Stränge, Basenpaarung, große und kleine Furche.', coordinates: 'Röntgenstrukturanalyse, 1,9 Å (Drew et al. 1981)', reference: 'PDB 1BNA', license: PDB_LICENSE, assembly: 'Doppelstrang (zwei Ketten) = asymmetrische Einheit', keywords: ['DNA', 'Doppelhelix', '1BNA', 'Nukleinsäure', 'Basenpaare'] },
  { id: 'trna', name: 'Transfer-RNA (Phenylalanin)', category: 'makromolekuele', file: 'molecules/1ehz.cif', note: 'tRNA aus Hefe in L-Form; überträgt Aminosäuren bei der Proteinbiosynthese.', coordinates: 'Röntgenstrukturanalyse, 1,93 Å (Shi & Moore 2000)', reference: 'PDB 1EHZ', license: PDB_LICENSE, assembly: 'Monomer', keywords: ['tRNA', 'RNA', '1EHZ', 'Proteinbiosynthese'] },
];

export const CATALOG: readonly CatalogEntry[] = [...smallEntries, ...macroEntries];

export function findEntry(id: string): CatalogEntry | undefined {
  return CATALOG.find((e) => e.id === id);
}

type MoleculeCallback = (fileName: string, text: string) => void;
const pending = new Map<string, { resolve: (t: string) => void; reject: (e: Error) => void }>();
const cache = new Map<string, string>();

function installReceiver(): void {
  const w = window as unknown as { __SIVEX_MOLECULE__?: MoleculeCallback };
  if (w.__SIVEX_MOLECULE__) return;
  w.__SIVEX_MOLECULE__ = (fileName, text) => {
    cache.set(fileName, text);
    pending.get(fileName)?.resolve(text);
    pending.delete(fileName);
  };
}

/**
 * Lädt eine Katalogdatei als Datenskript molecules/<datei>.js relativ zur Seite.
 * Klassische Skripte funktionieren auf dem Webserver (auch in Unterverzeichnissen), im iframe,
 * im SCORM-Paket und lokal per Doppelklick (file://), wo fetch gesperrt ist.
 * Es wird nur auf Dateien im eigenen Anwendungsordner zugegriffen.
 */
export function fetchEntryText(entry: CatalogEntry): Promise<string> {
  const fileName = entry.file.split('/').pop()!;
  const hit = cache.get(fileName);
  if (hit !== undefined) return Promise.resolve(hit);
  installReceiver();
  const running = pending.get(fileName);
  if (running) return new Promise((resolve, reject) => {
    const prev = running;
    pending.set(fileName, { resolve: (t) => { prev.resolve(t); resolve(t); }, reject: (e) => { prev.reject(e); reject(e); } });
  });
  return new Promise((resolve, reject) => {
    pending.set(fileName, { resolve, reject });
    const script = document.createElement('script');
    script.src = `molecules/${encodeURIComponent(fileName)}.js`;
    script.async = true;
    script.onload = () => {
      script.remove();
      const p = pending.get(fileName);
      if (p) { pending.delete(fileName); p.reject(new Error(`Moleküldaten ${fileName} unvollständig`)); }
    };
    script.onerror = () => {
      script.remove();
      const p = pending.get(fileName);
      pending.delete(fileName);
      p?.reject(new Error(`Moleküldaten ${fileName} nicht gefunden`));
    };
    document.head.append(script);
  });
}

export function searchCatalog(query: string): CatalogEntry[] {
  const q = query.trim().toLocaleLowerCase('de');
  if (!q) return [...CATALOG];
  return CATALOG.filter((e) => [e.name, e.formula ?? '', e.reference, ...e.keywords].some((s) => s.toLocaleLowerCase('de').includes(q)));
}
