import type { Project } from './project.ts';

const LOCKFILE = 'pnpm-lock.yaml';

/*
 * The lockfile has to match the package.json files, because the Dockerfile and CI install with
 * --frozen-lockfile. CI of the template checks that pnpm would write the same file.
 */

/** An entry with everything that is indented below it. */
interface Block {
  key: string;
  lines: string[];
}

/**
 * Removes a dependency of one workspace package. `pruneLockfile` then removes what is not needed
 * any more.
 */
export function removeLockedDependency(project: Project, importer: string, name: string): void {
  editImporters(project, importer, (block) => {
    const dependencies = blocksIn(block.lines, 6);
    const kept = dependencies.filter(({ key }) => key !== name);
    if (dependencies.length - kept.length !== 1) {
      throw new Error(`${LOCKFILE}: ${importer} does not depend on ${name}`);
    }
    return { ...block, lines: kept.flatMap(({ lines }) => lines) };
  });
}

/** Removes a dependency of the root, also from its package.json. */
export function removeRootDependency(project: Project, name: string): void {
  project.removeLines('package.json', `"${name}"`, 1);
  removeLockedDependency(project, '.', name);
}

export function removeLockedImporter(project: Project, importer: string): void {
  editImporters(project, importer, () => null);
}

export function renameLockedImporter(project: Project, from: string, to: string): void {
  editImporters(project, from, ({ lines: [, ...rest] }) => ({
    key: to,
    lines: [`  ${to}:`, ...rest],
  }));
}

/** Removes every package that no workspace package needs any more, directly or through others. */
export function pruneLockfile(project: Project): void {
  const sections = readSections(project);
  const snapshots = new Map(sections.snapshots.map((block) => [block.key, block]));
  const needed = new Set<string>();
  const waiting: string[] = [];
  const need = (name: string, version: string) => {
    // A dependency with another name than its package has the full key as its version.
    const key = snapshots.has(version) ? version : `${name}@${version}`;
    if (version.startsWith('link:') || needed.has(key)) return;
    if (!snapshots.has(key)) throw new Error(`${LOCKFILE}: ${key} is missing`);
    needed.add(key);
    waiting.push(key);
  };

  for (const importer of sections.importers) {
    for (const { key, lines } of blocksIn(importer.lines, 6)) {
      const version = lines.map((line) => /^ {8}version: (.+)$/.exec(line)?.[1]).find(Boolean);
      if (version) need(key, unquote(version));
    }
  }
  for (let key = waiting.pop(); key !== undefined; key = waiting.pop()) {
    let group = '';
    for (const line of snapshots.get(key)?.lines ?? []) {
      group = /^ {4}(\w+):/.exec(line)?.[1] ?? group;
      if (group !== 'dependencies' && group !== 'optionalDependencies') continue;
      const [, name, version] = /^ {6}('[^']+'|[^:]+): (.+)$/.exec(line) ?? [];
      if (name && version) need(unquote(name), unquote(version));
    }
  }

  // An entry of `packages` has no peers in its key: `name@1.0.0`, not `name@1.0.0(peer@2.0.0)`.
  const packages = new Set([...needed].map((key) => key.replace(/\(.*$/, '')));
  writeSections(project, {
    ...sections,
    packages: sections.packages.filter(({ key }) => packages.has(key)),
    snapshots: sections.snapshots.filter(({ key }) => needed.has(key)),
  });
}

interface Sections {
  before: string;
  importers: Block[];
  packages: Block[];
  snapshots: Block[];
}

function readSections(project: Project): Sections {
  const text = project.read(LOCKFILE);
  // The part before is about pnpm itself, in a document of its own.
  const [, before = '', importers = '', packages = '', snapshots = ''] =
    /^(.*\nimporters:\n)(.*)\npackages:\n(.*)\nsnapshots:\n(.*)$/s.exec(text) ?? [];
  const sections = {
    before,
    importers: blocksIn(importers.split('\n'), 2),
    packages: blocksIn(packages.split('\n'), 2),
    snapshots: blocksIn(snapshots.split('\n'), 2),
  };
  if (Object.values(sections).some(({ length }) => length === 0)) {
    throw new Error(`${LOCKFILE} does not have the expected parts`);
  }
  return sections;
}

function writeSections(project: Project, sections: Sections): void {
  const { before, importers, packages, snapshots } = sections;
  const join = (blocks: Block[]) => blocks.map(({ lines }) => `\n${lines.join('\n')}\n`).join('');
  project.write(
    LOCKFILE,
    `${before}${join(importers)}\npackages:\n${join(packages)}\nsnapshots:\n${join(snapshots)}`,
  );
}

function editImporters(project: Project, key: string, edit: (block: Block) => Block | null): void {
  const sections = readSections(project);
  if (!sections.importers.some((block) => block.key === key)) {
    throw new Error(`${LOCKFILE}: ${key} is missing`);
  }
  const importers = sections.importers.flatMap((block) =>
    block.key === key ? (edit(block) ?? []) : block,
  );
  writeSections(project, { ...sections, importers });
}

/**
 * Splits lines into the entries at an indentation. Lines that are less indented, such as the names
 * of groups, become blocks without a key. Empty lines are left out.
 */
function blocksIn(lines: string[], indent: number): Block[] {
  const blocks: Block[] = [];
  for (const line of lines) {
    if (line === '') continue;
    const depth = line.search(/\S/);
    if (depth > indent) blocks.at(-1)?.lines.push(line);
    else blocks.push({ key: depth === indent ? keyOf(line) : '', lines: [line] });
  }
  return blocks;
}

/** `'@scope/name@1.0.0':` or `name@1.0.0: {}` */
const keyOf = (line: string) =>
  unquote(/^\s*('[^']+'|.+?):(?: \{\})?$/.exec(line)?.[1] ?? line.trim());

const unquote = (text: string) => text.replace(/^'(.*)'$/, '$1');
