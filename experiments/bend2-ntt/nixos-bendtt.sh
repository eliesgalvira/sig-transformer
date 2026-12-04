#!/bin/sh
# nixos-bendtt.sh
# Starts the BendTT kernel that `bend --verdict` built, on NixOS.
#
# Lean links the kernel against /lib64/ld-linux-x86-64.so.2, which NixOS does
# not provide, so bend cannot start it. This script starts the same, unmodified
# binary through the glibc loader that bend itself uses.
#
# Use it in two steps:
#
#   1. Build the kernel once (needs Lean 4.34.0 on PATH). On NixOS this step
#      ends with "Could not start dynamically linked executable"; the kernel
#      is built all the same, under ~/.bend/bendtt/<hash>/.
#
#        bend PROOF.bend --verdict
#
#   2. Recheck through this script:
#
#        BENDTT="$PWD/nixos-bendtt.sh" bend PROOF.bend --verdict
#
# BEND_BIN names the bend binary whose loader to borrow (default: bend on PATH).
# BENDTT_KERNEL names the kernel binary (default: the newest under ~/.bend/bendtt).

set -eu

bend_bin=${BEND_BIN:-$(command -v bend || true)}
if [ -z "$bend_bin" ] || [ ! -f "$bend_bin" ]; then
  echo "nixos-bendtt: bend not found; set BEND_BIN" >&2
  exit 2
fi

kernel=${BENDTT_KERNEL:-$(ls -t "$HOME"/.bend/bendtt/*/bendtt 2>/dev/null | head -n 1)}
if [ -z "$kernel" ] || [ ! -x "$kernel" ]; then
  echo "nixos-bendtt: no built kernel under ~/.bend/bendtt; run bend --verdict once with Lean on PATH" >&2
  exit 2
fi

# The ELF interpreter of bend is a Nix store path to ld-linux; reuse it.
loader=$(head -c 4096 "$bend_bin" | grep -a -o -m 1 '/nix/store/[^[:cntrl:] ]*/ld-linux-x86-64\.so\.2' || true)
if [ -z "$loader" ] || [ ! -x "$loader" ]; then
  echo "nixos-bendtt: could not read a Nix loader from $bend_bin" >&2
  exit 2
fi

exec "$loader" --library-path "$(dirname "$loader")" "$kernel" "$@"
