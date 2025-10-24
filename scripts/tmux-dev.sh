#!/usr/bin/env bash
set -euo pipefail

SESSION="voyage"
PROJECT_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
ENV_FILE="$PROJECT_ROOT/.env"

if ! command -v tmux >/dev/null 2>&1; then
  echo "tmux is not installed. Please install tmux first." >&2
  exit 1
fi

if tmux has-session -t "$SESSION" 2>/dev/null; then
  echo "Session '$SESSION' already exists. Attaching..."
  tmux attach -t "$SESSION"
  exit 0
fi

tmux new-session -d -s "$SESSION" \
  "cd $PROJECT_ROOT && set -a && source $ENV_FILE && npm run -w @voyage/api dev"

tmux split-window -h \
  "cd $PROJECT_ROOT && set -a && source $ENV_FILE && npm run -w @voyage/worker dev"

tmux select-pane -t 0

tmux split-window -v \
  "cd $PROJECT_ROOT && npm run -w @voyage/web dev"

if command -v watch >/dev/null 2>&1; then
  tmux split-window -v -t 1 \
    "cd $PROJECT_ROOT && watch -n 2 'docker compose ps'"
fi

# Arrange panes: |-
# Pane 0: API (top-left)
# Pane 1: Worker (top-right)
# Pane 2: Web (bottom-left)
# Pane 3: docker status (bottom-right, optional)
tmux select-layout tiled 2>/dev/null || true

# Focus on API pane by default
tmux select-pane -t 0

tmux attach -t "$SESSION"
