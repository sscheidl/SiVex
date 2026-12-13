"""Erzeugt die 3D-Koordinaten der kleinen Moleküle des Katalogs (SiVex Molecular Viewer).

Verfahren: isomerischer SMILES -> RDKit ETKDGv3 (fester Zufallswert) -> MMFF94-Optimierung
-> MDL-Molfile V2000 (Kekulé-Bindungsordnungen). Jede Datei bekommt eine Herkunftszeile.
Prüft dabei Summenformel und CIP-Deskriptoren (R/S, E/Z) gegen die Sollwerte des Katalogs.

Aufruf (aus apps/molekuelviewer):  python3 -I tools/generate_small_molecules.py
Ergebnis: public/molecules/<id>.sdf und tools/small-molecules.lock.json
"""
import hashlib, json, math, pathlib, sys
from rdkit.Geometry import Point3D
from rdkit import Chem, rdBase
from rdkit.Chem import AllChem, rdMolDescriptors
from rdkit.Chem import rdCIPLabeler

ROOT = pathlib.Path(__file__).resolve().parent.parent
SPEC = json.loads((ROOT / 'src' / 'library' / 'small-molecules.json').read_text('utf8'))
OUT = ROOT / 'public' / 'molecules'
SEED = 20261209

def set_experimental(mol, exp):
    """Setzt eine experimentelle Gasphasengeometrie (Bindungslänge r in Angström, Winkel in Grad).
    Atomreihenfolge wie von RDKit nach AddHs: Zentralatom bzw. erstes Atom zuerst."""
    kind, r = exp['type'], exp['r']
    if kind == 'diatomic':
        pts = [(0, 0, 0), (r, 0, 0)]
    elif kind == 'linear3':                      # X=Y=X, Reihenfolge X, Y, X
        pts = [(-r, 0, 0), (0, 0, 0), (r, 0, 0)]
    elif kind == 'bent-central-first':           # Z(H)2, Reihenfolge Z, H, H
        h = math.radians(exp['angle']) / 2
        pts = [(0, 0, 0), (r * math.sin(h), r * math.cos(h), 0), (-r * math.sin(h), r * math.cos(h), 0)]
    elif kind == 'bent-central-middle':          # X=Z=X, Reihenfolge X, Z, X
        h = math.radians(exp['angle']) / 2
        pts = [(r * math.sin(h), r * math.cos(h), 0), (0, 0, 0), (-r * math.sin(h), r * math.cos(h), 0)]
    elif kind == 'pyramidal':                    # ZH3, Reihenfolge Z, H, H, H
        a = math.radians(exp['angle'])
        # Winkel theta zwischen Bindung und C3-Achse aus dem H-Z-H-Winkel
        st = math.sqrt((1 - math.cos(a)) / 1.5)
        ct = math.sqrt(1 - st * st)
        pts = [(0, 0, 0)] + [(r * st * math.cos(k * 2 * math.pi / 3), r * st * math.sin(k * 2 * math.pi / 3), -r * ct) for k in range(3)]
    else:
        raise SystemExit(f'unbekannter Geometrietyp {kind}')
    if len(pts) != mol.GetNumAtoms():
        raise SystemExit(f'Atomzahl passt nicht zu {kind}')
    conf = mol.GetConformer()
    for i, p in enumerate(pts):
        conf.SetAtomPosition(i, Point3D(*p))

def build(entry):
    mol = Chem.MolFromSmiles(entry['smiles'])
    if mol is None:
        raise SystemExit(f"{entry['id']}: SMILES nicht lesbar")
    formula = rdMolDescriptors.CalcMolFormula(mol)
    if formula != entry['formula']:
        raise SystemExit(f"{entry['id']}: Summenformel {formula} statt {entry['formula']}")
    molh = Chem.AddHs(mol)
    params = AllChem.ETKDGv3(); params.randomSeed = SEED
    if AllChem.EmbedMolecule(molh, params) != 0:
        raise SystemExit(f"{entry['id']}: Einbettung fehlgeschlagen")
    exp = entry.get('experimental')
    if exp:
        set_experimental(molh, exp)
        ff = 'exp'
    elif AllChem.MMFFHasAllMoleculeParams(molh):
        AllChem.MMFFOptimizeMolecule(molh, maxIters=5000)
        ff = 'MMFF94'
    else:
        AllChem.UFFOptimizeMolecule(molh, maxIters=5000)
        ff = 'UFF'
    Chem.AssignStereochemistryFrom3D(molh)
    rdCIPLabeler.AssignCIPLabels(molh)
    cip = {}
    for a in molh.GetAtoms():
        if a.HasProp('_CIPCode'):
            cip[f"{a.GetSymbol()}{a.GetIdx() + 1}"] = a.GetProp('_CIPCode')
    for b in molh.GetBonds():
        if b.HasProp('_CIPCode'):
            cip[f"bond{b.GetBeginAtomIdx() + 1}-{b.GetEndAtomIdx() + 1}"] = b.GetProp('_CIPCode')
    expect = entry.get('cip')
    if expect is not None and sorted(cip.values()) != sorted(expect):
        raise SystemExit(f"{entry['id']}: CIP {cip} statt {expect}")
    Chem.Kekulize(molh, clearAromaticFlags=True)
    molh.SetProp('_Name', entry['name'])
    block = Chem.MolToMolBlock(molh, kekulize=True, includeStereo=True)
    lines = block.split('\n')
    # Kopfzeile 2 im V2000-Format: Initialen(2) Programm(8) Datum MMDDYYHHmm(10) Dimension(2)
    lines[1] = "  SiVex   12092612003D"
    method = 'experimentelle Gasphasengeometrie' if ff == 'exp' else f"RDKit {rdBase.rdkitVersion} ETKDGv3 seed={SEED} + {ff}"
    lines[2] = f"SiVex Molecular Viewer; Koordinaten: {method}; CC0-1.0"
    text = '\n'.join(lines) + f"> <SIVEX_ID>\n{entry['id']}\n\n> <SMILES>\n{entry['smiles']}\n\n$$$$\n"
    return text, formula, cip, ff

def main():
    OUT.mkdir(parents=True, exist_ok=True)
    lock = {'rdkit': rdBase.rdkitVersion, 'seed': SEED, 'molecules': {}}
    for entry in SPEC:
        text, formula, cip, ff = build(entry)
        path = OUT / f"{entry['id']}.sdf"
        path.write_text(text, 'utf8')
        lock['molecules'][entry['id']] = {
            'formula': formula, 'cip': cip, 'forcefield': ff,
            'sha256': hashlib.sha256(text.encode('utf8')).hexdigest(),
        }
        print(f"{entry['id']:<24} {formula:<10} {ff:<6} {cip}")
    (ROOT / 'tools' / 'small-molecules.lock.json').write_text(json.dumps(lock, indent=2, ensure_ascii=False) + '\n', 'utf8')

if __name__ == '__main__':
    main()
