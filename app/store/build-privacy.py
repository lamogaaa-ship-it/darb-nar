#!/usr/bin/env python3
"""يولّد privacy.html (صفحة سياسة الخصوصية، عربي وإنجليزي) من privacy-ar.md وprivacy-en.md.
تشغيل: python3 app/store/build-privacy.py   (من جذر المستودع). مفيش مكتبات برّه بايثون. الصفحة ملف واحد من غير سكربت ولا طلبات برّه.
سطر «ملحوظة للمراجعة» (الاقتباس اللي بيبدأ بـ>) بيتشال من الصفحة. الحقول بين [ ] لازم تتملّي قبل النشر."""
import html, re, pathlib
D = pathlib.Path(__file__).parent
def inline(s):
    s = html.escape(s, quote=False)
    s = re.sub(r'\*\*(.+?)\*\*', r'<strong>\1</strong>', s)
    s = re.sub(r'`(.+?)`', r'<code dir="ltr">\1</code>', s)
    s = re.sub(r'\[([^\]]+)\]\((https?://[^)]+)\)', r'<a href="\2" rel="noopener noreferrer">\1</a>', s)
    return s
def md(text):
    out, lines, i, ul, tb = [], text.split('\n'), 0, False, []
    def close():
        nonlocal ul, tb
        if ul: out.append('</ul>'); ul = False
        if tb:
            rows = [r for r in tb if not re.match(r'^\|[-| ]+\|$', r)]
            out.append('<div class="t"><table>' + ''.join('<tr>' + ''.join(('<th>' if k == 0 else '<td>') + inline(c.strip()) + ('</th>' if k == 0 else '</td>') for c in r.strip('|').split('|')) + '</tr>' for k, r in enumerate(rows)) + '</table></div>'); tb = []
    for l in lines:
        if l.startswith('>'): close(); continue
        if l.startswith('|'): tb.append(l); continue
        close()
        if l.startswith('# '): out.append('<h1>' + inline(l[2:]) + '</h1>')
        elif l.startswith('## '): out.append('<h2>' + inline(l[3:]) + '</h2>')
        elif l.startswith('- '):
            if not ul: out.append('<ul>'); ul = True
            out.append('<li>' + inline(l[2:]) + '</li>')
        elif l.strip(): out.append('<p>' + inline(l) + '</p>')
    close(); return '\n'.join(out)
page = f'''<!DOCTYPE html>
<html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>سياسة الخصوصية · Privacy Policy: ضرب نار</title>
<style>
body{{margin:0;background:#17120e;color:#ffe9cf;font:16px/1.8 system-ui,"Segoe UI",Tahoma,sans-serif}}
main{{max-width:760px;margin:0 auto;padding:24px 18px 64px}}
nav{{display:flex;gap:12px;margin-bottom:18px}} nav a{{color:#ff5a1f;font-weight:700}}
h1{{font-size:26px;margin:0 0 8px}} h2{{font-size:19px;margin:28px 0 6px;color:#ff5a1f}}
a{{color:#ff9d6e}} code{{background:#2a2119;padding:1px 5px;border-radius:4px}}
.t{{overflow-x:auto}} table{{border-collapse:collapse;width:100%;font-size:15px}} th,td{{border:1px solid #4a3a2c;padding:6px 8px;vertical-align:top;text-align:start}} th{{background:#2a2119}}
section+section{{margin-top:56px;padding-top:32px;border-top:2px solid #4a3a2c}}
</style></head><body><main>
<nav><a href="#ar">العربي</a><a href="#en">English</a></nav>
<section id="ar" lang="ar" dir="rtl">
{md((D/'privacy-ar.md').read_text(encoding='utf-8'))}
</section>
<section id="en" lang="en" dir="ltr">
{md((D/'privacy-en.md').read_text(encoding='utf-8'))}
</section>
</main></body></html>
'''
(D/'privacy.html').write_text(page, encoding='utf-8'); print('privacy.html', len(page), 'bytes')
