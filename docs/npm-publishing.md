# Publishing TheOne to npm

## Routine releases

The package is `dsh-theone`. This repository uses [publish.yml](../.github/workflows/publish.yml) and npm trusted publishing. Use Node.js 24.22.3 or newer in the 24.x line for the DSH 0.4.0-rc.1 tests.

1. Update the version in `package.json` and `package-lock.json`. Write `.github/release-notes/v<version>.md` with a title on its first line.
2. Run `npm ci --ignore-scripts`, `npm run typecheck`, `npm test`, `npm run pack:plugin` and `npm run test:compat`. Commit the regenerated `dist/` files, including new modules.
3. Push the version, code, build and notes together to `main`. The workflow runs the checks, tags the commit, creates a GitHub Release and publishes the same archive to npm with provenance. It also requests a mirror refresh.
4. Check the workflow result and verify both `npm view dsh-theone@latest version dist.integrity` and the GitHub Release attachment. The release can appear before the npm step finishes.

## First publication

For a new package without a trusted publisher, work from the release checkout using Node.js 24.

```sh
npm ci --ignore-scripts
npm run typecheck
npm test
npm run pack:plugin
npm run test:compat
npm login --registry=https://registry.npmjs.org/
VERSION=$(node -p 'require("./package.json").version')
npm publish ".dsh-test/dsh-theone-$VERSION.tgz" --access public --registry=https://registry.npmjs.org/
```

Complete npm's account and two-factor verification in your browser. Publish the archive produced by `pack:plugin`, which checks its contents and excludes local settings and the original `Readme.txt`.

## Enable GitHub publishing

After the first publication, open the package settings on npmjs.com and add a GitHub Actions trusted publisher:

- Organization or user: `YunongDai2005`
- Repository: `dsh-theone`
- Workflow filename: `publish.yml`
- Environment name: leave empty
- Allow direct publishing with `npm publish`

No npm token needs to be stored in GitHub. The workflow uses GitHub's temporary OIDC credentials and publishes with provenance.

With the workflow on the default branch, a manually published non-prerelease GitHub Release also triggers npm publication when its tag exactly matches `v<version>`. The workflow skips an existing release or npm version and can be re-run to complete an interrupted publication.

## Check availability

```sh
npm view dsh-theone version --registry=https://registry.npmjs.org/
```

Once the package is available, use `dsh-theone` as the package name with the official npm installation source in DSH. Search indexing may take additional time.

Reference: https://docs.npmjs.com/trusted-publishers/

## Host and browser type checks

DSH declares two different `Context.sessions` services: the Host SessionStore and the browser ISessions controller. Check these entry points in separate TypeScript programs (`tsconfig.tests.json` and `tsconfig.client.json`) so declaration merging cannot give browser code the Host service type. `npm run typecheck` checks both programs; `npm run build` emits both before bundling the browser entry. The browser entry remains type checked; no API casts or runtime changes are needed.
