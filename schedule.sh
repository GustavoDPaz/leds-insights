#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
MARKER="# leds-insights-collect"
START_HOUR=8
END_HOUR=19
UNINSTALL=0

while [[ $# -gt 0 ]]; do
  case "$1" in
    --uninstall)
      UNINSTALL=1
      shift
      ;;
    --start)
      START_HOUR="${2:?Missing value for --start}"
      shift 2
      ;;
    --end)
      END_HOUR="${2:?Missing value for --end}"
      shift 2
      ;;
    *)
      echo "Uso: $0 [--start 8] [--end 19] [--uninstall]" >&2
      exit 1
      ;;
  esac
done

CURRENT_CRON="$(crontab -l 2>/dev/null || true)"
CLEANED_CRON="$(printf '%s\n' "$CURRENT_CRON" | grep -vF "$MARKER" || true)"

if [[ "$UNINSTALL" -eq 1 ]]; then
  printf '%s\n' "$CLEANED_CRON" | sed '/^$/d' | crontab -
  echo "Agendamento removido do crontab."
  exit 0
fi

if ! [[ "$START_HOUR" =~ ^[0-9]+$ && "$END_HOUR" =~ ^[0-9]+$ ]] || (( START_HOUR < 0 || END_HOUR > 23 || START_HOUR > END_HOUR )); then
  echo "Intervalo de horas inválido: ${START_HOUR}..${END_HOUR}" >&2
  exit 1
fi

PYTHON_BIN="$(command -v python3 || command -v python || true)"
if [[ -z "$PYTHON_BIN" ]]; then
  echo "Python 3 não encontrado no PATH." >&2
  exit 1
fi

mkdir -p "$SCRIPT_DIR/data"
LOG_FILE="$SCRIPT_DIR/data/collect.log"
CRON_LINE="0 ${START_HOUR}-${END_HOUR} * * 1-5 cd \"$SCRIPT_DIR\" && \"$PYTHON_BIN\" \"$SCRIPT_DIR/collect.py\" >> \"$LOG_FILE\" 2>&1 $MARKER"

{
  if [[ -n "$CLEANED_CRON" ]]; then
    printf '%s\n' "$CLEANED_CRON"
  fi
  printf '%s\n' "$CRON_LINE"
} | crontab -

echo "Agendamento instalado no crontab (Seg-Sex, ${START_HOUR}h-${END_HOUR}h, a cada 1h)."
echo "Linha: $CRON_LINE"
