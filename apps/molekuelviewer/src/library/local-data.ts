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
 * Lädt eine lokale Moleküldatei als Datenskript molecules/<datei>.js relativ zur Seite.
 * Klassische Skripte funktionieren auf dem Webserver (auch in Unterverzeichnissen), im iframe,
 * im SCORM-Paket und lokal per Doppelklick (file://), wo fetch gesperrt ist.
 * Es wird nur auf Dateien im eigenen Anwendungsordner zugegriffen.
 */
export function fetchMoleculeText(fileName: string): Promise<string> {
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
