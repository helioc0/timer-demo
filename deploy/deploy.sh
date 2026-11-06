#!/usr/bin/env bash
set -euo pipefail
archive=${1:?Arquivo em falta}
root=${2:?Diretório em falta}
revision=${3:?Revisão em falta}
mode=${4:-host}
export TIMER_PROXY_NETWORK=${5:-}
[[ "$root" =~ ^/[a-zA-Z0-9_/-]+$ && "$root" != / && "$root" != *'..'* ]] || exit 1
[[ "$revision" =~ ^[a-f0-9]{40}$ ]] || exit 1
[[ "$archive" =~ ^/tmp/presentation-timer-[0-9]+-[0-9]+\.tar\.gz$ ]] || exit 1
[[ "$mode" == host || "$mode" == docker ]] || exit 1
[[ "$mode" != docker || "$TIMER_PROXY_NETWORK" =~ ^[a-zA-Z0-9_.-]+$ ]] || exit 1
docker compose version >/dev/null
docker info >/dev/null
mkdir -p "$root/releases"
# Impede sobreposição com deploys manuais nesta mesma pasta.
exec 9>"$root/deploy.lock"
flock -w 600 9
release="$root/releases/$revision"
mkdir -p "$release"
tar -xzf "$archive" -C "$release"
rm -f -- "$archive"
previous=$(readlink -f "$root/current" 2>/dev/null || true)
compose() {
    local directory=$1
    shift
    if [[ "$mode" == docker ]]; then
        docker compose --project-name presentation-timer -f "$directory/deploy/compose.caddy-docker.yaml" "$@"
    else
        docker compose --project-name presentation-timer -f "$directory/compose.yaml" "$@"
    fi
}
if ! compose "$release" up -d --build --wait --wait-timeout 120; then
    compose "$release" logs --tail=80 timer || true
    if [[ -n "$previous" && "$previous" == "$root/releases/"* && -d "$previous" ]]; then
        echo 'Falhou a verificação. A restaurar a versão anterior.'
        compose "$previous" up -d --build --wait --wait-timeout 120 || true
    fi
    exit 1
fi
ln -sfn "$release" "$root/current.next"
mv -Tf "$root/current.next" "$root/current"
printf 'Deploy concluído: %s\n' "$revision"
