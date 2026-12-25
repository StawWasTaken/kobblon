#!/bin/bash
# Apply every migration in number order, both folders as one list.
# Each file whole, the way the Supabase SQL editor runs it.
cd "$(dirname "$0")/../.."
PSQL="psql -q -h 127.0.0.1 -p 5433 -U postgres -d postgres -v ON_ERROR_STOP=1"
fail=0
for f in $( (ls supabase/migrations/applied/*.sql; ls supabase/migrations/*.sql 2>/dev/null) \
            | grep -E '/[0-9]{4}_' | sort -t/ -k3 | awk -F/ '{print $NF" "$0}' | sort -n | cut -d' ' -f2- ); do
  out=$($PSQL -f "$f" 2>&1)
  if [ $? -ne 0 ]; then
    echo "FAILED: $f"
    echo "$out" | head -4
    fail=$((fail+1))
    :
  fi
done
echo "done, $fail failures"
