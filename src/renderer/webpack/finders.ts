import type { ComponentType } from "react";

import { Logger } from "../utils/Logger";
import { moduleCache, moduleChanges, onModuleLoaded, webpackRequire } from "./patchWebpack";
import type { ModuleId, WebpackModule } from "./types";

type Filter = (value: any) => boolean;

function sourceMatches(source: string, code: ReadonlyArray<string | RegExp>): boolean {
  return code.every((part) =>
    typeof part === "string" ? source.includes(part) : part.test(source),
  );
}

export const filters = {
  byProperties:
    (...properties: string[]): Filter =>
    (value) =>
      value != null &&
      (typeof value === "object" || typeof value === "function") &&
      properties.every((property) => value[property] !== undefined) &&
      value.__influxProbe__ === undefined,

  byCode:
    (...code: Array<string | RegExp>): Filter =>
    (value) =>
      typeof value === "function" && sourceMatches(Function.prototype.toString.call(value), code),
};

function* exportCandidates(module: WebpackModule): Generator<any> {
  const { exports } = module;
  if (exports == null) return;
  yield exports;
  if (typeof exports !== "object" && typeof exports !== "function") return;
  for (const key of Object.keys(exports)) {
    let value: unknown;
    try {
      value = exports[key];
    } catch {
      continue;
    }
    if (value != null && value !== exports) yield value;
  }
}

function firstMatch(module: WebpackModule, filter: Filter): any {
  for (const candidate of exportCandidates(module)) {
    try {
      if (filter(candidate)) return candidate;
    } catch {}
  }
  return undefined;
}

export function find(filter: Filter): any {
  for (const module of moduleCache.values()) {
    const match = firstMatch(module, filter);
    if (match !== undefined) return match;
  }
  return undefined;
}

export const findByProperties = (...properties: string[]) =>
  find(filters.byProperties(...properties));
export const findByCode = (...code: Array<string | RegExp>) => find(filters.byCode(...code));

export function waitFor(filter: Filter, callback: (value: any) => void): void {
  const existing = find(filter);
  if (existing !== undefined) return callback(existing);
  const unsubscribe = onModuleLoaded((module) => {
    const match = firstMatch(module, filter);
    if (match === undefined) return;
    unsubscribe();
    callback(match);
  });
}

function unwrapComponent(component: any): any {
  for (let depth = 0; depth < 5 && component != null && typeof component === "object"; depth++) {
    component = component.render ?? component.type;
  }
  return component;
}

function displayNameOf(component: any): string | undefined {
  for (let depth = 0; depth < 5 && component != null; depth++) {
    if (typeof component.displayName === "string") return component.displayName;
    component = component.render ?? component.type;
  }
  return undefined;
}

function* componentsByModule(code: string): Generator<any[]> {
  for (const id of search(code)) {
    let exports: any;
    try {
      exports = webpackRequire!(id);
    } catch (error) {
      new Logger("Finders").error(`Requiring module ${id} for component lookup threw`, error);
      continue;
    }
    yield [...exportCandidates({ exports })].filter(
      (value: any): boolean =>
        typeof value === "function" ||
        (value != null && typeof value === "object" && typeof value.$$typeof === "symbol"),
    );
  }
}

export function findComponentByDisplayName(
  code: string,
  displayName: string,
): ComponentType<any> | undefined {
  for (const components of componentsByModule(code)) {
    const match = components.find((component) => displayNameOf(component) === displayName);
    if (match) return match;
  }
  return undefined;
}

export function findComponentByCode(
  code: string,
  displayName?: string,
): ComponentType<any> | undefined {
  for (const components of componentsByModule(code)) {
    const byName =
      displayName && components.find((component) => component.displayName === displayName);
    if (byName) return byName;
    const bySource = components.find((component) => {
      const render = unwrapComponent(component);
      return (
        typeof render === "function" && Function.prototype.toString.call(render).includes(code)
      );
    });
    if (bySource) return bySource;
    if (components.length === 1) return components[0];
    const wrapped = components.filter((component) => typeof component === "object");
    if (wrapped.length === 1) return wrapped[0];
  }
  return undefined;
}

const factorySources = new Map<ModuleId, string>();
const classNames = new Map<string, string>();
let factoriesReadAt = -1;

function readFactories(): void {
  if (!webpackRequire || factoriesReadAt === moduleChanges) return;
  factoriesReadAt = moduleChanges;
  for (const [id, factory] of Object.entries(webpackRequire.m)) {
    if (factorySources.has(id)) continue;
    const source = factory.toString();
    factorySources.set(id, source);
    if (!source.includes(".module__")) continue;
    for (const [, className, prefix] of source.matchAll(/"((\w+\.module__\w+?___)[^"]+)"/g)) {
      if (!classNames.has(prefix)) classNames.set(prefix, className);
    }
  }
}

export function search(...code: Array<string | RegExp>): ModuleId[] {
  readFactories();
  return [...factorySources].filter(([, source]) => sourceMatches(source, code)).map(([id]) => id);
}

export function findClassName(prefix: string): string | undefined {
  if (!classNames.has(prefix)) readFactories();
  return classNames.get(prefix);
}
