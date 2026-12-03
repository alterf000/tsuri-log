#!/usr/bin/env bash
set -euo pipefail

ORIGIN_URL=$(git remote get-url origin)
npm run build

GH_ID=$(gh api user --jq '.id')
GH_LOGIN=$(gh api user --jq '.login')
TMPDIR=$(mktemp -d)
trap 'rm -rf "$TMPDIR"' EXIT

cp -r dist/. "$TMPDIR/"
touch "$TMPDIR/.nojekyll"

cd "$TMPDIR"
git init -b gh-pages
git config user.name "$GH_LOGIN"
git config user.email "${GH_ID}+${GH_LOGIN}@users.noreply.github.com"
git add -A
git commit -m "Deploy TsuriLog PWA ($(date -Iseconds))"
git remote add origin "$ORIGIN_URL"
git -c credential.helper='!gh auth git-credential' push -f origin gh-pages

echo "Deployed to GitHub Pages (origin: $ORIGIN_URL)"
