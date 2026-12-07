#!/bin/sh
# يشغّل كل الفحوص. أي فشل يوقف بنتيجة غير صفرية.
cd "$(dirname "$0")/.." || exit 1
python3 tools/stamp.py --check || exit 1
for t in financial vacate renew transfer; do
  python3 tests/${t}_check.py 2>&1 | grep -E "^FAIL|نجحت|فشل:" ; [ "$(python3 tests/${t}_check.py >/dev/null 2>&1; echo $?)" = 0 ] || exit 1
done
echo "كل المجموعات نجحت"
