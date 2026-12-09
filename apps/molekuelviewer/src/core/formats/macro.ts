/**
 * Prüf- und Übersichtsparser für PDB und PDBx/mmCIF (Makromoleküle).
 *
 * Topologie, Bindungen und Sekundärstruktur übernimmt die Rendering-Engine (NGL, Residuen-
 * vorlagen und DSSP-artige Zuweisung bzw. HELIX/SHEET-Angaben der Datei). Der Core prüft die
 * Datei vorab und ermittelt, was die Oberfläche anbieten soll: Polymertyp, Ketten, Liganden,
 * Wasserstoffatome und ob sich biologische Einheit und asymmetrische Einheit unterscheiden.
 */
import { ImportError, parseError } from '../errors';
import type { MacroSummary, PolymerKind } from '../molecule';

const AMINO = new Set('ALA ARG ASN ASP CYS GLN GLU GLY HIS ILE LEU LYS MET PHE PRO SER THR TRP TYR VAL SEC PYL MSE'.split(' '));
const NUCLEIC = new Set('A C G U T I DA DC DG DT DU DI'.split(' '));
const WATER = new Set(['HOH', 'WAT', 'DOD', 'H2O']);

interface Acc {
  atoms: number; chains: Set<string>; residues: Set<string>; het: Set<string>;
  amino: number; nucleic: number; hydrogens: number; models: Set<string>; badCoords: number; firstBad: number;
}
const newAcc = (): Acc => ({ atoms: 0, chains: new Set(), residues: new Set(), het: new Set(), amino: 0, nucleic: 0, hydrogens: 0, models: new Set(), badCoords: 0, firstBad: -1 });

function record(acc: Acc, model: string, chain: string, resName: string, resKey: string, element: string, x: number, y: number, z: number, line: number) {
  if (acc.models.size && !acc.models.has(model)) { acc.models.add(model); return; }
  acc.models.add(model);
  if (acc.models.size > 1) return; // nur das erste Modell zählen
  acc.atoms++;
  acc.chains.add(chain);
  if (![x, y, z].every(Number.isFinite)) { acc.badCoords++; if (acc.firstBad < 0) acc.firstBad = line; }
  const key = `${chain}|${resKey}`;
  if (!acc.residues.has(key)) {
    acc.residues.add(key);
    if (AMINO.has(resName)) acc.amino++;
    else if (NUCLEIC.has(resName)) acc.nucleic++;
    else if (!WATER.has(resName)) acc.het.add(resName);
  }
  if (element === 'H' || element === 'D') acc.hydrogens++;
}

function polymerOf(acc: Acc): PolymerKind {
  if (acc.amino >= 2 && acc.nucleic >= 2) return 'mixed';
  if (acc.amino >= 2) return 'protein';
  if (acc.nucleic >= 2) return 'nucleic';
  return 'none';
}

function finish(acc: Acc, extra: Omit<MacroSummary, 'atomCount' | 'chains' | 'polymer' | 'residueCount' | 'hetGroups' | 'hasHydrogens' | 'modelCount'>, format: string): MacroSummary {
  if (acc.atoms === 0) throw new ImportError('no-atoms', `Die ${format}-Datei enthält keine Atomkoordinaten.`);
  if (acc.badCoords) throw new ImportError('invalid-coordinates', `Die ${format}-Datei enthält ungültige Koordinaten (zuerst in Zeile ${acc.firstBad}).`);
  return {
    atomCount: acc.atoms,
    chains: [...acc.chains],
    polymer: polymerOf(acc),
    residueCount: acc.residues.size,
    hetGroups: [...acc.het].sort(),
    hasHydrogens: acc.hydrogens > 0,
    modelCount: acc.models.size,
    ...extra,
  };
}

// ------------------------------------------------------------------ PDB

export function summarizePdb(text: string): MacroSummary {
  const lines = text.replace(/\r\n?/g, '\n').split('\n');
  const acc = newAcc();
  let model = '1';
  let idCode = '', title = '';
  const biomol = new Map<string, { chains: Set<string>; ops: number; nonIdentity: boolean }>();
  let currentBiomol = '';
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i];
    const rec = l.slice(0, 6);
    if (rec === 'HEADER') idCode = l.slice(62, 66).trim();
    else if (rec === 'TITLE ') title += (title ? ' ' : '') + l.slice(10).trim();
    else if (rec === 'MODEL ') model = l.slice(10, 14).trim() || String(i);
    else if (rec === 'ATOM  ' || rec === 'HETATM') {
      if (l.length < 54) throw parseError('eine PDB-Datei', i + 1, 'Atomzeile zu kurz');
      // Leere Felder ergäben mit Number() den Wert 0 – sie gelten als ungültige Koordinate
      const coord = (a: number, b: number) => { const f = l.slice(a, b); return f.trim() === '' ? NaN : Number(f); };
      const x = coord(30, 38), y = coord(38, 46), z = coord(46, 54);
      let el = l.slice(76, 78).trim();
      if (!el) el = l.slice(12, 16).trim().replace(/[^A-Za-z]/g, '').slice(0, 1);
      el = el.charAt(0).toUpperCase() + el.slice(1).toLowerCase();
      record(acc, model, l.slice(21, 22).trim() || '_', l.slice(17, 20).trim(), l.slice(22, 27), el, x, y, z, i + 1);
    } else if (l.startsWith('REMARK 350')) {
      const bm = /BIOMOLECULE:\s*(\d+)/.exec(l);
      if (bm) { currentBiomol = bm[1]; biomol.set(currentBiomol, { chains: new Set(), ops: 0, nonIdentity: false }); continue; }
      const b = biomol.get(currentBiomol);
      if (!b) continue;
      const ch = /APPLY THE FOLLOWING TO CHAINS:\s*(.*)$/.exec(l) ?? /AND CHAINS:\s*(.*)$/.exec(l);
      if (ch) ch[1].split(/[,\s]+/).filter(Boolean).forEach((c) => b.chains.add(c));
      const mt = /BIOMT(\d)\s+(\d+)\s+(\S+)\s+(\S+)\s+(\S+)\s+(\S+)/.exec(l);
      if (mt) {
        const row = Number(mt[1]);
        if (row === 1) b.ops++;
        const vals = [Number(mt[3]), Number(mt[4]), Number(mt[5]), Number(mt[6])];
        const ident = [0, 0, 0, 0]; ident[row - 1] = 1;
        if (vals.some((v, k) => Math.abs(v - ident[k]) > 1e-4)) b.nonIdentity = true;
      }
    }
  }
  const first = biomol.get('1') ?? [...biomol.values()][0];
  const differs = !!first && (first.ops > 1 || first.nonIdentity || (first.chains.size > 0 && [...acc.chains].some((c) => !first.chains.has(c))));
  return finish(acc, { assemblyCount: biomol.size, assemblyDiffers: differs, title, idCode }, 'PDB');
}

// ------------------------------------------------------------------ mmCIF

/** Zerlegt CIF-Text in Token (Werte und Schlüssel), beachtet Anführungszeichen und ;-Textfelder. */
function* cifTokens(text: string): Generator<{ v: string; line: number; quoted: boolean }> {
  const lines = text.replace(/\r\n?/g, '\n').split('\n');
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i];
    if (l.startsWith(';')) {
      let buf = l.slice(1);
      const start = i + 1;
      while (++i < lines.length && !lines[i].startsWith(';')) buf += '\n' + lines[i];
      yield { v: buf.trim(), line: start, quoted: true };
      continue;
    }
    let k = 0;
    while (k < l.length) {
      const c = l[k];
      if (c === ' ' || c === '\t') { k++; continue; }
      if (c === '#') break;
      if (c === "'" || c === '"') {
        let e = k + 1;
        while (e < l.length && !(l[e] === c && (e + 1 === l.length || l[e + 1] === ' ' || l[e + 1] === '\t'))) e++;
        yield { v: l.slice(k + 1, e), line: i + 1, quoted: true };
        k = e + 1;
        continue;
      }
      let e = k;
      while (e < l.length && l[e] !== ' ' && l[e] !== '\t') e++;
      yield { v: l.slice(k, e), line: i + 1, quoted: false };
      k = e;
    }
  }
}

interface CifData { items: Map<string, string>; loops: Array<{ fields: string[]; rows: string[][]; lines: number[] }> }

export function readCif(text: string): CifData {
  const items = new Map<string, string>();
  const loops: CifData['loops'] = [];
  const it = cifTokens(text);
  let tok = it.next();
  let sawData = false;
  while (!tok.done) {
    const t = tok.value;
    if (!t.quoted && /^data_/i.test(t.v)) { if (sawData) break; sawData = true; tok = it.next(); continue; }
    if (!t.quoted && t.v.toLowerCase() === 'loop_') {
      const fields: string[] = [];
      tok = it.next();
      while (!tok.done && !tok.value.quoted && tok.value.v.startsWith('_')) { fields.push(tok.value.v.toLowerCase()); tok = it.next(); }
      const rows: string[][] = [], rowLines: number[] = [];
      let row: string[] = [];
      while (!tok.done) {
        const v = tok.value;
        if (!v.quoted && (v.v.startsWith('_') || v.v.toLowerCase() === 'loop_' || /^data_/i.test(v.v))) break;
        if (row.length === 0) rowLines.push(v.line);
        row.push(v.v);
        if (row.length === fields.length) { rows.push(row); row = []; }
        tok = it.next();
      }
      if (row.length) throw parseError('eine mmCIF-Datei', rowLines[rowLines.length - 1] ?? null, `Tabelle ${fields[0]?.split('.')[0] ?? ''} unvollständig`);
      loops.push({ fields, rows, lines: rowLines });
      continue;
    }
    if (!t.quoted && t.v.startsWith('_')) {
      const val = it.next();
      if (val.done) break;
      items.set(t.v.toLowerCase(), val.value.v);
      tok = it.next();
      continue;
    }
    tok = it.next();
  }
  if (!sawData) throw parseError('eine mmCIF-Datei', null, 'Kein „data_“-Block gefunden');
  return { items, loops };
}

/** Wert(e) einer Kategorie – aus einer Schleife oder als Einzelwert. */
function column(cif: CifData, name: string): string[] {
  const loop = cif.loops.find((l) => l.fields.includes(name));
  if (loop) { const k = loop.fields.indexOf(name); return loop.rows.map((r) => r[k]); }
  const v = cif.items.get(name);
  return v === undefined ? [] : [v];
}

export function summarizeMmcif(text: string): MacroSummary {
  const cif = readCif(text);
  const site = cif.loops.find((l) => l.fields.includes('_atom_site.cartn_x'));
  if (!site) throw new ImportError('no-atoms', 'Die mmCIF-Datei enthält keine Atomkoordinaten (_atom_site fehlt).');
  const f = (n: string) => site.fields.indexOf('_atom_site.' + n);
  const ix = f('cartn_x'), iy = f('cartn_y'), iz = f('cartn_z');
  const iel = f('type_symbol'), icomp = f('label_comp_id'), iasym = f('auth_asym_id') >= 0 ? f('auth_asym_id') : f('label_asym_id');
  const iseq = f('auth_seq_id') >= 0 ? f('auth_seq_id') : f('label_seq_id');
  const iins = f('pdbx_pdb_ins_code'), imodel = f('pdbx_pdb_model_num'), ilasym = f('label_asym_id');
  const acc = newAcc();
  const labelAsyms = new Set<string>();
  site.rows.forEach((r, k) => {
    const cnum = (v: string) => (v.trim() === '' || v === '?' || v === '.' ? NaN : Number(v));
    const x = cnum(r[ix]), y = cnum(r[iy]), z = cnum(r[iz]);
    const el = iel >= 0 ? r[iel] : '';
    if (ilasym >= 0) labelAsyms.add(r[ilasym]);
    record(acc, imodel >= 0 ? r[imodel] : '1', iasym >= 0 ? r[iasym] : '_', icomp >= 0 ? r[icomp] : '', `${iseq >= 0 ? r[iseq] : k}${iins >= 0 ? r[iins] : ''}`, el.charAt(0).toUpperCase() + el.slice(1).toLowerCase(), x, y, z, site.lines[k]);
  });
  const asmIds = column(cif, '_pdbx_struct_assembly.id');
  const genAsm = column(cif, '_pdbx_struct_assembly_gen.assembly_id');
  const genOps = column(cif, '_pdbx_struct_assembly_gen.oper_expression');
  const genAsyms = column(cif, '_pdbx_struct_assembly_gen.asym_id_list');
  const firstAsm = asmIds[0];
  let differs = false;
  if (firstAsm !== undefined) {
    const covered = new Set<string>();
    genAsm.forEach((a, k) => {
      if (a !== firstAsm) return;
      const ops = genOps[k] ?? '1';
      if (ops !== '1') differs = true;
      (genAsyms[k] ?? '').split(',').forEach((s) => covered.add(s.trim()));
    });
    if ([...labelAsyms].some((s) => !covered.has(s))) differs = true;
  }
  const title = cif.items.get('_struct.title') ?? '';
  const idCode = cif.items.get('_entry.id') ?? '';
  return finish(acc, { assemblyCount: asmIds.length, assemblyDiffers: differs, title: title === '?' ? '' : title, idCode }, 'mmCIF');
}
