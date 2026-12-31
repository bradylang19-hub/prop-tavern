#!/bin/bash
# Puts /home/user/prop-tavern online. The live branch keeps one commit only, so hourly data does not pile up.
set -e
cd /home/user/prop-tavern
for f in board results sims fantasy; do python3 -c "import json,sys;json.load(open(sys.argv[1]))" $f.json; done
export GIT_INDEX_FILE=$(mktemp -u); git add -A -f; t=$(git write-tree); rm -f "$GIT_INDEX_FILE"
c=$(printf 'Refresh Prop Tavern\n\nCo-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>\nClaude-Session: https://claude.ai/code/session_01VE8Z5GkvbLuNKDjPvuotcU\n' | git commit-tree $t)
git push -f origin $c:refs/heads/gh-pages
