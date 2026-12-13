import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import SMALL from '../../src/library/small-molecules.json';
import { BALL_SCALE, HIDDEN_SCALE, SPACEFILL_SCALE, STICK_RADIUS, blendLabel, bondRadius, clampBlend, sphereScale } from '../../src/renderer/blend';
import { importText, vdwRadius } from '../../src/core';

const ROOT = path.resolve(__dirname, '../..');
const DATA = path.join(ROOT, 'public/molecules');
const LOCK = JSON.parse(fs.readFileSync(path.join(ROOT, 'tools/small-molecules.lock.json'), 'utf8'));

describe('Modellüberblendung', () => {
  it('Stützstellen: Stab, Kugel-Stab, Kalotte mit unskalierten vdW-Radien', () => {
    expect(sphereScale(0)).toBe(HIDDEN_SCALE);
    expect(sphereScale(1)).toBe(BALL_SCALE);
    expect(sphereScale(2)).toBe(SPACEFILL_SCALE);
    expect(SPACEFILL_SCALE).toBe(1);
    expect(bondRadius(0)).toBe(STICK_RADIUS);
  });
  it('ist stetig und monoton (keine Sprünge beim Ziehen des Reglers)', () => {
    let prev = sphereScale(0), prevB = bondRadius(0);
    for (let i = 1; i <= 2000; i++) {
      const t = i / 1000;
      const s = sphereScale(t), b = bondRadius(t);
      expect(s).toBeGreaterThanOrEqual(prev);
      expect(s - prev).toBeLessThan(0.002);
      expect(b).toBeLessThanOrEqual(prevB);
      expect(prevB - b).toBeLessThan(0.0002);
      prev = s; prevB = b;
    }
  });
  it('im Stabmodell liegen alle Atomkugeln der Katalogelemente im Stab', () => {
    for (const el of ['H', 'C', 'N', 'O', 'S', 'P', 'Cl', 'Fe']) expect(sphereScale(0) * vdwRadius(el)).toBeLessThanOrEqual(STICK_RADIUS);
  });
  it('fängt ungültige Reglerwerte ab', () => {
    expect(clampBlend(-3)).toBe(0);
    expect(clampBlend(7)).toBe(2);
    expect(clampBlend(NaN)).toBe(1);
    expect(blendLabel(0)).toBe('Stabmodell');
    expect(blendLabel(1)).toBe('Kugel-Stab-Modell');
    expect(blendLabel(2)).toBe('Kalottenmodell');
  });
});

describe('Molekülbibliothek', () => {
  it('jeder Eintrag hat Datei, Prüfsumme, Identitätsverweis und Hinweis', () => {
    expect(SMALL.length).toBe(40);
    const ids = new Set<string>();
    for (const e of SMALL) {
      expect(ids.has(e.id)).toBe(false); ids.add(e.id);
      const file = path.join(DATA, `${e.id}.sdf`);
      expect(fs.existsSync(file), e.id).toBe(true);
      const sha = crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
      expect(sha, `${e.id}: Datei weicht von tools/small-molecules.lock.json ab`).toBe(LOCK.molecules[e.id].sha256);
      expect(e.pubchemCid).toBeGreaterThan(0);
      expect(e.displayFormula.length).toBeGreaterThan(0);
      expect(['anorganisch', 'organisch', 'stereochemie', 'biochemie']).toContain(e.category);
    }
  });
  it('Stereodeskriptoren der Katalogeinträge stimmen mit der Erzeugung überein', () => {
    for (const e of SMALL) expect([...Object.values(LOCK.molecules[e.id].cip as Record<string, string>)].sort(), e.id).toEqual([...e.cip].sort());
  });
  it('Makromoleküle: mmCIF-Dateien vollständig lesbar, Prüfsummen dokumentiert', () => {
    const doc = fs.readFileSync(path.join(ROOT, 'docs/MOLEKUELDATEN.md'), 'utf8');
    for (const f of ['4hhb', '1a6m', '1aki', '1ubq', '1crn', '1ema', '1bna', '1ehz']) {
      const text = fs.readFileSync(path.join(DATA, `${f}.cif`), 'utf8');
      const m = importText(`${f}.cif`, text);
      expect(m.macro!.idCode.toLowerCase()).toBe(f);
      const sha = crypto.createHash('sha256').update(text).digest('hex');
      expect(doc, `${f}: Prüfsumme fehlt in MOLEKUELDATEN.md`).toContain(sha);
    }
  });
});
