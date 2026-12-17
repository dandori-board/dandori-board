#!/usr/bin/env bash
set -euo pipefail

root="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

command -v node >/dev/null || { echo "Node.js 20 or newer is required" >&2; exit 1; }

link() {
  if [ -e "$2" ] && [ ! -L "$2" ]; then
    echo "$2 already exists and is not a link. Move it and run this again." >&2
    exit 1
  fi
  mkdir -p "$(dirname "$2")"
  ln -sfn "$1" "$2"
}

link "$root/bin/dandori.js" "$HOME/.local/bin/dandori"
link "$root/skills/dandori" "$HOME/.claude/skills/dandori"

if [ $# -gt 0 ]; then
  "$root/bin/dandori.js" use "$1"
fi

if [ "$(uname)" = Linux ]; then
  applications="${XDG_DATA_HOME:-$HOME/.local/share}/applications"
  mkdir -p "$applications"
  # The full path to Node is needed because desktop menus do not load the shell profile.
  cat > "$applications/dandori.desktop" <<EOF
[Desktop Entry]
Type=Application
Name=Dandori
Comment=Personal kanban board
Exec="$(command -v node)" "$root/bin/dandori.js" open --stop-when-idle
Icon=$root/assets/logo.svg
Terminal=false
Categories=Office;ProjectManagement;
EOF
fi

echo "Installed. Run 'dandori open' to see the board. If 'dandori' is not found, add ~/.local/bin to your PATH."
