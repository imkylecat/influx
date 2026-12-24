import type { ModuleFactory, ModuleId, Patch, PatchReplacement } from "../webpack/types";

const canonicalized = new WeakMap<RegExp, RegExp>();

export function canonicalizeMatch<T extends string | RegExp>(match: T): T;
export function canonicalizeMatch(match: string | RegExp): string | RegExp {
  if (typeof match === "string") return match;
  let canonical = canonicalized.get(match);
  if (!canonical) {
    canonical = new RegExp(
      match.source.replace(/(?<!\\)\\i/g, String.raw`(?:[A-Za-z_$][\w$]*)`),
      match.flags,
    );
    canonicalized.set(match, canonical);
  }
  canonical.lastIndex = 0;
  return canonical;
}

function canonicalizeReplace(
  replace: PatchReplacement["replace"],
  plugin: string,
): PatchReplacement["replace"] {
  const self = `Influx.plugins[${JSON.stringify(plugin)}]`;
  if (typeof replace === "function") {
    return (...match) => replace(...(match as [string, ...unknown[]])).replaceAll("$self", self);
  }
  return replace.replaceAll("$self", self);
}

function matchesFind(code: string, find: string | RegExp): boolean {
  return typeof find === "string" ? code.includes(find) : canonicalizeMatch(find).test(code);
}

const textChecks = new WeakMap<Patch[], RegExp>();

// Checking every text find at once is much faster than one at a time, and most modules match none.
function matchesAnyText(code: string, pending: Patch[]): boolean {
  let check = textChecks.get(pending);
  if (!check) {
    check = new RegExp(
      pending
        .map(({ find }) => find)
        .filter((find) => typeof find === "string")
        .map((find) => find.replace(/[\\^$.*+?()[\]{}|]/g, String.raw`\$&`))
        .join("|"),
    );
    textChecks.set(pending, check);
  }
  return check.test(code);
}

interface PatchLogger {
  error(...values: unknown[]): void;
}

const reportedFailures = new WeakSet<Patch>();

export function patchFactory(
  id: ModuleId,
  factory: ModuleFactory,
  pending: Patch[],
  logger: PatchLogger,
): ModuleFactory {
  if (pending.length === 0) return factory;
  let code = Function.prototype.toString.call(factory);
  let compiled: ModuleFactory | undefined;
  const appliedBy: string[] = [];
  const hasText = matchesAnyText(code, pending);

  for (let index = 0; index < pending.length; index++) {
    const patch = pending[index];
    if (!hasText && !compiled && typeof patch.find === "string") continue;
    if (!matchesFind(code, patch.find)) continue;

    let candidate = code;
    let failure: string | undefined;
    for (const { match, replace } of Array.isArray(patch.replacement)
      ? patch.replacement
      : [patch.replacement]) {
      const next = candidate.replace(
        canonicalizeMatch(match) as RegExp,
        canonicalizeReplace(replace, patch.plugin) as string,
      );
      if (next === candidate) {
        failure = `replacement ${String(match)} had no effect`;
        break;
      }
      candidate = next;
    }

    if (failure === undefined) {
      try {
        compiled = (0, eval)(
          `// Influx patched module ${id} (${[...appliedBy, patch.plugin].join(", ")})\n0,${candidate.replace(/^\d+(?=\()/, "function")}\n//# sourceURL=InfluxPatched/${id}`,
        );
      } catch (error) {
        failure = `patched code failed to compile: ${String(error)}`;
      }
    }

    if (failure !== undefined) {
      if (!reportedFailures.has(patch)) {
        reportedFailures.add(patch);
        logger.error(`Patch by ${patch.plugin} failed on module ${id}, ${failure}. Skipping it.`, {
          find: patch.find,
        });
      }
      continue;
    }
    if (!patch.all) pending.splice(index--, 1);
    code = candidate;
    appliedBy.push(patch.plugin);
  }

  return compiled ?? factory;
}
