import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { importText } from '../../src/core';
import { readCif } from '../../src/core/formats/macro';
import { profile } from '../../src/embed/profile';

test('Embed-Original 1A3N enthält das α₂β₂-Tetramer und vier Hämgruppen', () => {
  const bytes = readFileSync(new URL(`../../embed/public/molecules/${profile.file}`, import.meta.url));
  expect(createHash('sha256').update(bytes).digest('hex')).toBe('7cd2eb16d3469a3ef32864f33ee2ca09258b1b1fff2c1c83214b9af3087f93dd');
  const text = bytes.toString('utf8');
  expect(importText(profile.file, text).macro).toMatchObject({
    idCode: '1A3N', modelCount: 1, chains: ['A', 'B', 'C', 'D'], hetGroups: ['HEM'],
    assemblyCount: 1, assemblyDiffers: false, atomCount: 4997,
  });
  const { items, loops } = readCif(text);
  expect(items.get('_pdbx_struct_assembly.oligomeric_count')).toBe('4');
  expect(items.get('_pdbx_struct_assembly_gen.oper_expression')).toBe('1');
  expect(items.get('_pdbx_struct_assembly_gen.asym_id_list')).toBe('A,B,C,D,E,F,G,H,I,J,K,L');
  expect(items.get('_pdbx_struct_oper_list.type')).toBe('identity operation');
  const atoms = loops.find((loop) => loop.fields.includes('_atom_site.type_symbol'))!;
  const column = (name: string) => atoms.fields.indexOf(`_atom_site.${name}`);
  const observedHemeIron = atoms.rows
    .filter((row) => row[column('label_comp_id')] === 'HEM' && row[column('type_symbol')] === 'FE')
    .map((row) => [row[column('label_asym_id')], row[column('auth_asym_id')]]);
  expect(observedHemeIron).toEqual([['E', 'A'], ['F', 'B'], ['G', 'C'], ['H', 'D']]);
});
