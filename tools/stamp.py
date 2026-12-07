"""يحدّث رقم النسخة (?v=) لملف css/style.css ولكل ملفات js/*.js في index.html من محتواهما.
شغّله قبل أي commit غيّر أحدهما:   python3 tools/stamp.py
tests/stamp_check.py يتأكد أن الأرقام محدّثة."""
import hashlib, os, re, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
import glob
FILES = ['css/style.css'] + sorted(os.path.relpath(f, ROOT).replace(os.sep, '/') for f in glob.glob(os.path.join(ROOT, 'js', '*.js')))
def stamp(path):
    return hashlib.sha1(open(os.path.join(ROOT, path), 'rb').read()).hexdigest()[:8]
def run(check=False):
    p = os.path.join(ROOT, 'index.html'); s = open(p, encoding='utf-8').read(); bad = []
    for f in FILES:
        pat = re.compile(r'(%s\?v=)[0-9a-f]+' % re.escape(f)); want = stamp(f)
        m = pat.search(s)
        if not m: bad.append(f + ' (غير مرجوع في index.html)'); continue
        if m.group(0) != m.group(1) + want:
            bad.append(f)
            s = pat.sub(m.group(1) + want, s)
    if check: return bad
    open(p, 'w', encoding='utf-8').write(s); return bad
if __name__ == '__main__':
    bad = run(check='--check' in sys.argv)
    if '--check' in sys.argv:
        print('FAIL أرقام النسخ قديمة: ' + ', '.join(bad) + ' — شغّل python3 tools/stamp.py' if bad else 'PASS أرقام النسخ محدّثة'); sys.exit(1 if bad else 0)
    print('حُدّثت: ' + ', '.join(bad) if bad else 'لا تغيير')
