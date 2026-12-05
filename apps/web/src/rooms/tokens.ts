export const PY = "def self lambda yield import async await print range __init__ with as pass ";
export const KT = "val fun class object when -> {} data sealed suspend ; ";
export const JS = "const => async await import export </> {} npm let ?. ...";

export const tok = (s: string, n: number): string => s[((n % s.length) + s.length) % s.length]!;
