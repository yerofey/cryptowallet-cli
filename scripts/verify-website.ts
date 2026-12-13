import { join, posix } from 'node:path';

const destination = process.argv[2] ?? '_site';
const origin = 'https://yerofey.github.io';
const baseurl = '/cryptowallet-cli';
const pages = [
  'index.html',
  'recover/index.html',
  'chains/index.html',
  'cli/index.html',
  'sdk/index.html',
  'migration/index.html',
];
const allowedPages = new Set([...pages, '404.html']);
const searchFile = 'assets/js/search-data.json';
const files = new Set(
  [...new Bun.Glob('**/*').scanSync({ cwd: destination, dot: true })]
    .map((file) => file.replaceAll('\\', '/')),
);
const errors: string[] = [];
const anchors = new Map<string, Set<string>>();
const links: { page: string; href: string }[] = [];

function pageUrl(page: string): URL {
  return new URL(`${baseurl}/${page.replace(/(^|\/)index\.html$/, '$1')}`, origin);
}

function checkLink(href: string, page: string): string | undefined {
  let url: URL;
  let route: string;
  let fragment: string;
  try {
    url = new URL(href, pageUrl(page));
    if (url.origin !== origin) return;
    route = decodeURIComponent(url.pathname);
    fragment = decodeURIComponent(url.hash.slice(1));
  } catch {
    errors.push(`${page}: invalid link ${href}`);
    return;
  }

  if (route !== baseurl && !route.startsWith(`${baseurl}/`)) {
    errors.push(`${page}: link is outside ${baseurl}: ${href}`);
    return;
  }

  const path = route.slice(baseurl.length + 1);
  const target = files.has(path) ? path : posix.join(path, 'index.html');
  if (!files.has(target)) {
    errors.push(`${page}: link points to a missing file: ${href}`);
    return;
  }

  if (fragment && fragment.toLowerCase() !== 'top' && anchors.get(target)?.has(fragment) === false) {
    errors.push(`${page}: link points to a missing fragment: ${href}`);
  }

  return target;
}

for (const page of pages) {
  if (!files.has(page)) errors.push(`Missing built page ${page}`);
}

for (const file of [...files].sort()) {
  if (!allowedPages.has(file) && !file.startsWith('assets/')) {
    errors.push(`Unexpected file in the documentation build: ${file}`);
  }
  if (!file.endsWith('.html')) continue;

  const ids = new Set<string>();
  anchors.set(file, ids);
  new HTMLRewriter().on('[id], a[name], [href], [src]', {
    element(element) {
      const id = element.getAttribute('id');
      const name = element.tagName === 'a' ? element.getAttribute('name') : null;
      if (id) ids.add(id);
      if (name) ids.add(name);

      for (const attribute of ['href', 'src']) {
        const href = element.getAttribute(attribute);
        if (href) links.push({ page: file, href });
      }
    },
  }).transform(await Bun.file(join(destination, file)).text());

  if (pages.includes(file)) {
    if (!ids.has('search-input')) {
      errors.push(`${file}: missing the local search field`);
    }
    if (!ids.has('cw-theme') || !ids.has('cw-dark-theme')) {
      errors.push(`${file}: missing the theme selector or dark stylesheet`);
    }
  }
}

for (const { page, href } of links) checkLink(href, page);

if (files.has(searchFile)) {
  const index: unknown = await Bun.file(join(destination, searchFile)).json();
  const indexed = new Set<string>();
  if (index && typeof index === 'object' && !Array.isArray(index)) {
    for (const entry of Object.values(index)) {
      if (typeof entry?.url !== 'string') {
        errors.push(`${searchFile}: entry is missing a URL`);
        continue;
      }
      const target = checkLink(entry.url, searchFile);
      if (target) indexed.add(target);
    }
  }
  for (const page of pages) {
    if (!indexed.has(page)) errors.push(`${searchFile}: missing an entry for ${page}`);
  }
} else {
  errors.push(`Missing local search index ${searchFile}`);
}

if (errors.length) {
  console.error([...new Set(errors)].join('\n'));
  process.exitCode = 1;
} else {
  console.log(`Verified ${pages.length} documentation pages, local links, search, and theme assets.`);
}
