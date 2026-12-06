// Lets `node --experimental-strip-types` run our TypeScript (server, mock) and the sources of shared:
// maps @jetescape/shared to its src and adds ".ts" / "/index.ts" to extensionless relative imports.
import { existsSync, statSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";

const SHARED = new URL("../../packages/shared/src/index.ts", import.meta.url).href;

const isFile = (p) => existsSync(p) && statSync(p).isFile();

export async function resolve(specifier, context, next) {
  if (specifier === "@jetescape/shared") return next(SHARED, context);
  if ((specifier.startsWith("./") || specifier.startsWith("../")) && context.parentURL?.endsWith(".ts")) {
    const base = fileURLToPath(new URL(specifier, context.parentURL));
    for (const p of [base, base + ".ts", base + "/index.ts"]) if (isFile(p)) return next(pathToFileURL(p).href, context);
  }
  return next(specifier, context);
}
