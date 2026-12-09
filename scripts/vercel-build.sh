#!/bin/sh
set -eu

if [ -n "${npm_config_cache_dir:-}" ]; then
  export npm_config_cache="$npm_config_cache_dir"
elif [ -n "${NPM_CONFIG_CACHE_DIR:-}" ]; then
  export npm_config_cache="$NPM_CONFIG_CACHE_DIR"
fi

unset npm_config_cache_dir NPM_CONFIG_CACHE_DIR || true
npm test
npm run lint
exec npm run build
