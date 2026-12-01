# longevity-map
Map for visualizing longevity research today

[Style guide](docs/style-guide.md)

[Site directory data](data/sites.json) · [Directory criteria](docs/directory.md)

## Develop and publish

From the repository root, install the web dependencies and start Vite.

```sh
npm --prefix apps/web ci
npm --prefix apps/web run dev
```

Edit [data/sites.json](data/sites.json) to update the directory. Run the build
to validate the entries and generate the deployable site.

```sh
npm --prefix apps/web run build
```

GitHub Actions runs the same build on pushes to `main` and publishes
`apps/web/dist` to GitHub Pages.
