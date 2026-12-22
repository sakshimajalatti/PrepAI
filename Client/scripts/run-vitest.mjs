/**
 * Starts Vitest from its canonical (real) path.
 *
 * WHY: Vitest 5 bug on Windows (github.com/vitest-dev/vitest/issues/11872).
 * A terminal opened at "c:\..." (lowercase drive, VS Code's default) makes
 * Vitest load TWO copies of its runtime, and every suite fails with
 * "Vitest failed to find the current suite". realpathSync.native returns the
 * canonical "C:\..." casing. No effect on Linux/macOS (CI, Docker).
 * Remove this file once the upstream fix is released.
 */
import { realpathSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';

const cli = fileURLToPath(new URL('../node_modules/vitest/vitest.mjs', import.meta.url));
await import(pathToFileURL(realpathSync.native(cli)).href);
