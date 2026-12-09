/** Importfehler mit verständlicher deutscher Meldung für Schülerinnen, Schüler und Lehrkräfte. */
export type ImportErrorCode =
  | 'empty'
  | 'too-large'
  | 'binary'
  | 'unknown-format'
  | 'parse'
  | 'no-atoms'
  | 'too-many-atoms'
  | 'invalid-coordinates'
  | 'unsupported'
  | 'decompress';

export class ImportError extends Error {
  readonly code: ImportErrorCode;
  readonly detail: string;
  constructor(code: ImportErrorCode, message: string, detail = '') {
    super(message);
    this.name = 'ImportError';
    this.code = code;
    this.detail = detail;
  }
}

export function parseError(format: string, line: number | null, detail: string): ImportError {
  const where = line !== null ? ` (Zeile ${line})` : '';
  return new ImportError('parse', `Die Datei sieht aus wie ${format}, lässt sich aber nicht lesen${where}.`, detail);
}
