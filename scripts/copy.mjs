import { copyFileSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { execSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

// as we publish only the dist folder, we need to copy some meta files inside (readme/license/package.json)
// also changes paths inside the copied `package.json` (`dist/index.js` -> `index.js`)
const root = resolve(fileURLToPath(import.meta.url), '../..');
const target = resolve(process.cwd(), 'dist');
const pkgPath = resolve(process.cwd(), 'package.json');
const require = createRequire(resolve(root));

const options = process.argv.slice(2).reduce((args, arg) => {
  const [key, value] = arg.split('=');
  args[key.substring(2)] = value ?? true;

  return args;
}, {});

function copy(filename, from, to, newFilename = filename) {
  copyFileSync(resolve(from, filename), resolve(to, newFilename));
}

function rewrite(path, replacer) {
  try {
    const file = readFileSync(path).toString();
    const replaced = replacer(file);
    writeFileSync(path, replaced, { flush: true });
  } catch {
    // not found
  }
}

let rootVersion;

async function getRootVersion(bump = true) {
  if (rootVersion) {
    return rootVersion;
  }

  const pkg = require(resolve(root, './lerna.json'));
  rootVersion = pkg.version.replace(/^(\d+\.\d+\.\d+)-?.*$/, '$1');

  if (bump) {
    const parts = rootVersion.split('.');
    const inc = bump ? 1 : 0;
    const canary = String(options.canary).toLowerCase();

    switch (canary) {
      case 'major': {
        parts[0] = `${+parts[0] + inc}`;
        parts[1] = 0;
        parts[2] = 0;
        break;
      }
      case 'minor': {
        parts[1] = `${+parts[1] + inc}`;
        parts[2] = 0;
        break;
      }
      case 'patch':
      default: parts[2] = `${+parts[2] + inc}`;
    }

    rootVersion = parts.join('.');
  }

  return rootVersion;
}

/**
 * Checks next dev version number based on the `@mikro-orm/core` meta package via `npm show`.
 * We always use this package, so we ensure the version is the same for each package in the monorepo.
 */
async function getNextVersion() {
  const versions = [];

  try {
    const versionString = execSync(`npm show @mikro-orm/core versions --json`, { encoding: 'utf8', stdio: 'pipe' });
    const parsed = JSON.parse(versionString);
    versions.push(...parsed);
  } catch {
    // the package might not have been published yet
  }

  const version = await getRootVersion();

  if (versions.some(v => v === version)) {
    // eslint-disable-next-line no-console
    console.error(`before-deploy: A release with version ${version} already exists. Please increment version accordingly.`);
    process.exit(1);
  }

  const preid = options.preid ?? 'dev';
  const prereleaseNumbers = versions
    .filter(v => v.startsWith(`${version}-${preid}.`))
    .map(v => Number(v.match(/\.(\d+)$/)?.[1]));
  const lastPrereleaseNumber = Math.max(-1, ...prereleaseNumbers);

  return `${version}-${preid}.${lastPrereleaseNumber + 1}`;
}

if (options.canary) {
  const pkgJson = require(pkgPath);
  const nextVersion = await getNextVersion();
  pkgJson.version = nextVersion;

  for (const dep of Object.keys(pkgJson.dependencies ?? {})) {
    if (dep.startsWith('@mikro-orm/') || dep === 'mikro-orm') {
      const prefix = pkgJson.dependencies[dep].startsWith('^') ? '^' : '';
      pkgJson.dependencies[dep] = prefix + nextVersion;
    }
  }

  for (const dep of Object.keys(pkgJson.peerDependencies ?? {})) {
    if (dep.startsWith('@mikro-orm/') || dep === 'mikro-orm') {
      pkgJson.peerDependencies[dep] = nextVersion;
    }
  }

  // eslint-disable-next-line no-console
  console.info(`canary: setting version to ${nextVersion}`);

  writeFileSync(pkgPath, `${JSON.stringify(pkgJson, null, 2)}\n`, { flush: true });
}

if (options['pin-versions']) {
  const pkgJson = require(pkgPath);
  const version = await getRootVersion(false);

  for (const dep of Object.keys(pkgJson.dependencies ?? {})) {
    if (dep.startsWith('@mikro-orm/') || dep === 'mikro-orm') {
      pkgJson.dependencies[dep] = version;
    }
  }

  for (const dep of Object.keys(pkgJson.peerDependencies ?? {})) {
    if (dep.startsWith('@mikro-orm/') || dep === 'mikro-orm') {
      pkgJson.peerDependencies[dep] = version;
    }
  }

  // eslint-disable-next-line no-console
  console.info(`pin-versions: version ${version}`, pkgJson.dependencies);

  writeFileSync(pkgPath, `${JSON.stringify(pkgJson, null, 2)}\n`, { flush: true });

  // Sync jsr.json version and cross-package dependencies from package.json
  const jsrJsonPath = resolve(process.cwd(), 'jsr.json');

  try {
    const jsrJson = JSON.parse(readFileSync(jsrJsonPath, 'utf8'));
    const pkgJson = JSON.parse(readFileSync(pkgPath, 'utf8'));

    jsrJson.version = pkgJson.version;

    // Map dependencies and peerDependencies to JSR/npm specifiers
    const imports = {};

    for (const section of ['dependencies', 'peerDependencies']) {
      for (const [dep, ver] of Object.entries(pkgJson[section] ?? {})) {
        const prefix = dep.startsWith('@mikro-orm/') ? 'jsr' : 'npm';
        // JSR doesn't support OR version ranges — pick the last alternative
        const version = ver.includes('||') ? ver.split('||').pop().trim() : ver;

        // JSR has no optional peers, a `*` peer is only needed by code that is not published there
        if (version === '*') {
          continue;
        }

        imports[dep] ??= `${prefix}:${dep}@${version}`;
      }
    }

    if (Object.keys(imports).length > 0) {
      jsrJson.imports = imports;
    } else {
      delete jsrJson.imports;
    }

    writeFileSync(jsrJsonPath, JSON.stringify(jsrJson, null, 2) + '\n', { flush: true });
  } catch {
    // no jsr.json for this package
  }
}

copy('README.md', root, target);
copy('LICENSE',  root, target);
copy('package.json', process.cwd(), target);

if (resolve(process.cwd()) === resolve(root, 'packages/core')) {
  const version = options.canary ? await getNextVersion() : require(pkgPath).version;
  rewrite(resolve(target, 'utils/Utils.js'), pkg => pkg.replace(/#ORM_VERSION = '.*'/, `#ORM_VERSION = '${version}'`));
  rewrite(resolve(target, 'MikroORM.js'), pkg => pkg
      // do not use string literals, so bundlers won't try to resolve the extensions automatically
      .replace(`import('@mikro-orm/seeder')`, `import((() => '@mikro-orm/seeder')())`)
      .replace(`import('@mikro-orm/migrations')`, `import((() => '@mikro-orm/migrations')())`)
      .replace(`import('@mikro-orm/migrations-mongodb')`, `import((() => '@mikro-orm/migrations-mongodb')())`)
      .replace(`import('@mikro-orm/entity-generator')`, `import((() => '@mikro-orm/entity-generator')())`));
}

rewrite(resolve(target, 'package.json'), pkg => {
  return pkg.replace(/dist\//g, '').replace(/src\/(.*)\.ts/g, '$1.js');
});
