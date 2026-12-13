/** Kleine DOM-Hilfen ohne Framework. */
type Attrs = Record<string, string | number | boolean | undefined | null | EventListener>;
type Child = Node | string | null | undefined | false;

export function h<K extends keyof HTMLElementTagNameMap>(tag: K, attrs: Attrs = {}, ...children: Child[]): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === undefined || v === null || v === false) continue;
    if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v as EventListener);
    else if (k === 'class') el.className = String(v);
    else if (v === true) el.setAttribute(k, '');
    else el.setAttribute(k, String(v));
  }
  for (const c of children) if (c !== null && c !== undefined && c !== false) el.append(c);
  return el;
}

export function clear(el: Element): void { el.replaceChildren(); }

/** Summenformel mit tiefgestellten Ziffern (sicher, ohne innerHTML). */
export function formulaNode(formula: string): HTMLElement {
  const span = h('span', { class: 'formula' });
  for (const part of formula.match(/\d+|[^\d]+/g) ?? []) span.append(/^\d+$/.test(part) ? h('sub', {}, part) : part);
  return span;
}

export function formulaText(formula: string): string {
  const sub = '₀₁₂₃₄₅₆₇₈₉';
  return formula.replace(/\d/g, (d) => sub[Number(d)]);
}
