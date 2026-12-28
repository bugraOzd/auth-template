/** Paths with `/`, relative to the project. */
export type Files = Map<string, Buffer>;

/**
 * The files of a project in memory. Every change throws when it does not find what it expects, so a
 * change in the template cannot silently leave half of a feature behind.
 */
export class Project {
  readonly files: Files;

  constructor(files: Files) {
    this.files = new Map(files);
  }

  read(path: string): string {
    const content = this.files.get(path);
    if (!content) throw new Error(`${path} is not in the template`);
    return content.toString('utf8');
  }

  write(path: string, text: string): void {
    this.files.set(path, Buffer.from(text));
  }

  /** Removes a file, or a folder if the path ends with `/`. */
  remove(path: string): void {
    const paths = [...this.files.keys()].filter((file) =>
      path.endsWith('/') ? file.startsWith(path) : file === path,
    );
    if (paths.length === 0) throw new Error(`${path} is not in the template`);
    for (const file of paths) this.files.delete(file);
  }

  /** Moves a folder. Both paths end with `/`. */
  rename(from: string, to: string): void {
    const moved = [...this.files].filter(([path]) => path.startsWith(from));
    this.remove(from);
    for (const [path, content] of moved) this.files.set(to + path.slice(from.length), content);
  }

  /** Replaces a text that occurs exactly once. */
  replace(path: string, from: string, to: string): void {
    const parts = this.read(path).split(from);
    if (parts.length !== 2) this.fail(path, from, 1, parts.length - 1);
    this.write(path, parts.join(to));
  }

  /** Replaces a text that occurs at least once. */
  replaceAll(path: string, from: string, to: string): void {
    const text = this.read(path);
    if (!text.includes(from)) this.fail(path, from, 1, 0);
    this.write(
      path,
      text.replaceAll(from, () => to),
    );
  }

  /** Removes every line that contains the text. There must be exactly `count`. */
  removeLines(path: string, text: string, count: number): void {
    const lines = this.read(path).split('\n');
    const kept = lines.filter((line) => !line.includes(text));
    if (lines.length - kept.length !== count) {
      this.fail(path, text, count, lines.length - kept.length);
    }
    this.write(path, kept.join('\n'));
  }

  /** Removes everything from the start of one text up to the start of another. */
  cut(path: string, from: string, to: string): void {
    const text = this.read(path);
    const start = text.indexOf(from);
    if (start < 0 || text.includes(from, start + 1)) {
      this.fail(path, from, 1, text.split(from).length - 1);
    }
    const end = text.indexOf(to, start + from.length);
    if (end < 0) this.fail(path, to, 1, 0);
    this.write(path, text.slice(0, start) + text.slice(end));
  }

  /** Removes everything from the start of a text that occurs exactly once up to the end. */
  cutToEnd(path: string, from: string): void {
    const parts = this.read(path).split(from);
    if (parts.length !== 2) this.fail(path, from, 1, parts.length - 1);
    this.write(path, parts[0] ?? '');
  }

  /** Replaces a text in all files. Leaves files alone that are not text. */
  replaceEverywhere(from: string, to: string): void {
    for (const [path, content] of this.files) {
      if (content.includes(0) || !content.includes(from)) continue;
      this.write(
        path,
        content.toString('utf8').replaceAll(from, () => to),
      );
    }
  }

  private fail(path: string, text: string, expected: number, found: number): never {
    throw new Error(
      `${path}: expected ${JSON.stringify(text)} ${String(expected)} time(s), found ${String(found)}`,
    );
  }
}
