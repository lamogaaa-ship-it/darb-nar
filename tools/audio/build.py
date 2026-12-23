#!/usr/bin/env python3
"""
أداة الصوت لـ«ضرب نار»: أمر واحد بيعيد بناء assets/audio كله من الخام.

    python3 tools/audio/build.py --hits        أصوات الإصابة بس (hits/*.mp3)، وباقي الملفات زي ما هي
    python3 tools/audio/build.py [--zip ~/Projects/darb-nar-assets/sounds_source.zip] [--work DIR] [--out assets/audio]

بتعمل إيه:
  1. تفك sounds_source.zip (قراءة بس) في فولدر شغل خارج المستودع.
  2. تلاقي بداية كل طلقة (onset) في تسجيلات الضرب، وتختار الطلقات المعزولة وتقطّعها بداية نضيفة.
  3. تبني هوية لكل سلاح من الستة (الخام 4 أسلحة بس): نغمة، فلتر، طبقة سفلية (sub)، طبقة طقطقة، وطول.
  4. تبني ذيل بعيد لكل سلاح بتلفيف (convolution) أول الطلقة مع IR مولّد، فيطلع ذيل بنفس شخصية الطلقة.
  5. تقطّع ميكانيكا التعمير (magOut/magIn/bolt/pump) من تسجيلات التعمير.
  6. توحّد المستوى، وتشفّر MP3 مونو، وتكتب manifest.json (مصدر ورخصة كل ملف + قياسات) وSOURCES.md.
الاعتماد: python3 + numpy + ffmpeg. مفيش تشغيل لأي صوت على السماعات.
"""
import argparse, glob, hashlib, json, os, subprocess, sys, tempfile, zipfile, zlib
import numpy as np

SR = 44100
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
LIC_SHOTS = {'license': 'CC BY 3.0', 'by': 'Vincent Sevedge', 'url': 'https://opengameart.org/content/gunshot-sounds',
             'changed': True}
LIC_REL = {'license': 'CC0', 'by': 'SpringySpringo, zer0_sol', 'url': 'https://opengameart.org/', 'changed': True}


# ---------- أدوات أساسية ----------
def ff(x, af):
    """يمرّر مصفوفة float32 مونو في فلتر ffmpeg ويرجّعها (بنفس SR)."""
    p = subprocess.run(['ffmpeg', '-v', 'error', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-af', af,
                        '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-'], input=x.astype('<f4').tobytes(), capture_output=True)
    if p.returncode: sys.exit('ffmpeg: ' + p.stderr.decode()[:400])
    return np.frombuffer(p.stdout, dtype='<f4').astype(np.float64)


def load(path):
    p = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True)
    if p.returncode: sys.exit('ffmpeg: ' + p.stderr.decode()[:400])
    return np.frombuffer(p.stdout, dtype='<f4').astype(np.float64)


def rms_env(x, ms=2):
    w = max(1, int(SR * ms / 1000)); return np.sqrt(np.convolve(x * x, np.ones(w) / w, 'same'))


def onsets(x, ratio=5, minsep=.05, floor=.03):
    """بداية الأحداث: الطاقة (2ms) بتعدّي floor وتبقى ratio أضعاف طاقة آخر 20ms."""
    e = rms_env(x); w = int(SR * .002); out = []; i = int(SR * .02); last = -10 ** 9
    while i < len(x) - w:
        pre = e[max(0, i - int(SR * .02)):i].mean() + 1e-4
        if e[i] > floor and e[i] > ratio * pre and i - last > minsep * SR:
            j = i
            while j > 0 and e[j - 1] < e[j] and e[j - 1] > e[i] * .2: j -= 1
            out.append(j / SR); last = i; i += int(SR * minsep)
        else: i += w
    return out


def fade(x, a=0.0, b=0.0):
    x = x.copy(); n = len(x)
    na, nb = min(n, int(SR * a)), min(n, int(SR * b))
    if na: x[:na] *= np.linspace(0, 1, na) ** 1.5
    if nb: x[-nb:] *= np.linspace(1, 0, nb) ** 1.5
    return x


def cut(x, t0, t1, pre=.003, fin=.0008, fout=.03):
    s = max(0, int((t0 - pre) * SR)); e = min(len(x), int(t1 * SR))
    return fade(x[s:e], fin, fout)


def trim_tail(x, db=-55, keep=.01):
    """يقصّ الصمت في الآخر (تحت db نسبةً لأعلى قمة)."""
    if not len(x): return x
    th = np.abs(x).max() * 10 ** (db / 20); idx = np.where(np.abs(x) > th)[0]
    return x[:min(len(x), idx[-1] + int(SR * keep))] if len(idx) else x


def db(v): return 20 * np.log10(max(v, 1e-9))
def peak(x): return float(np.abs(x).max())
def rms(x): return float(np.sqrt((x * x).mean()))
def norm_peak(x, dbfs=-2.5): return x * (10 ** (dbfs / 20) / max(peak(x), 1e-9))


def onset_ms(x, frac=.1):
    """أول عينة قيمتها ≥ frac من القمة، بالمللي ثانية (الاختبار بيقارنها بعد فك الـMP3 في المتصفحات)."""
    return float(np.argmax(np.abs(x) >= peak(x) * frac) / SR * 1000)


def centroid(x):
    s = np.abs(np.fft.rfft(x * np.hanning(len(x)))); f = np.fft.rfftfreq(len(x), 1 / SR)
    return float((s * f).sum() / max(s.sum(), 1e-9))


def pitch(x, r): return ff(x, f'asetrate={int(SR * r)},aresample={SR}')


def mix(*parts):
    n = max(len(p[0]) + int(p[2] * SR) for p in parts); y = np.zeros(n)
    for x, g, at in parts: s = int(at * SR); y[s:s + len(x)] += x * g
    return y


def soft_limit(x, ceil=.89):
    """قصّ ناعم (tanh) عشان القمم تفضل تحت ceil من غير تشويه حاد."""
    return np.tanh(x / ceil) * ceil if peak(x) > ceil else x


def sub_thump(f0, f1, length, amp=1.0, seed=0):
    n = int(SR * length); t = np.arange(n) / SR
    f = f0 * (f1 / f0) ** (t / length); ph = 2 * np.pi * np.cumsum(f) / SR
    return np.sin(ph) * np.exp(-t * (5 / length)) * amp


def click(length=.008, hp=5000, amp=1.0, seed=1):
    r = np.random.default_rng(seed); n = int(SR * length); x = r.standard_normal(n) * np.linspace(1, 0, n) ** 3
    return ff(x, f'highpass=f={hp}') * amp


def make_ir(length, lp0, lp1, decay, seed, slap=()):
    """IR مولّد: ضوضاء بتقل وفلتر بيقفل مع الوقت (الأصوات البعيدة بتفقد الحدة) + صدى أرضي (slap)."""
    r = np.random.default_rng(seed); n = int(SR * length); x = r.standard_normal(n)
    out = np.zeros(n); y = 0.0; t = np.arange(n) / SR
    fc = lp0 * (lp1 / lp0) ** (t / length)
    a = 1 - np.exp(-2 * np.pi * fc / SR)
    for i in range(n): y += a[i] * (x[i] - y); out[i] = y
    out *= np.exp(-t * decay) * np.clip(t / .012, 0, 1)
    for d, g in slap:
        k = int(SR * d); out[k:k + 40] += g * r.standard_normal(40) * np.linspace(1, 0, 40)
    return out / max(np.abs(out).max(), 1e-9)


def fftconv(a, b):
    n = len(a) + len(b) - 1; N = 1 << (n - 1).bit_length()
    return np.fft.irfft(np.fft.rfft(a, N) * np.fft.rfft(b, N), N)[:n]


# ---------- الخام ----------
def unpack(zpath, work):
    d = os.path.join(work, 'raw'); os.makedirs(d, exist_ok=True)
    with zipfile.ZipFile(zpath) as z: z.extractall(d)
    return os.path.join(d, 'sounds')


def shot_pool(x, label, lo_gap=.5, maxlen=1.6, min_peak=.5):
    """طلقات معزولة: الحدث لازم قمته ≥ min_peak من أقوى حدث، والفاصل بعده يكفي ذيل (lo_gap)."""
    o = onsets(x); out = []
    pk = [peak(x[int(t * SR):int((t + .05) * SR)]) for t in o]; ref = max(pk)
    for i, t in enumerate(o):
        nxt = o[i + 1] if i + 1 < len(o) else len(x) / SR
        if pk[i] < min_peak * ref or nxt - t < lo_gap: continue
        out.append({'t': t, 'len': min(nxt - t - .01, maxlen), 'pk': pk[i], 'x': cut(x, t, t + min(nxt - t - .01, maxlen), fout=.05)})
    print(f'  {label}: {len(o)} حدث، {len(out)} طلقة معزولة', file=sys.stderr)
    return out


# ---------- وصفات الأسلحة ----------
# كل سلاح: مصدر، فهرس الطلقات المختارة، نغمة (r)، فلاتر، طبقات مولّدة، أطوال، وIR الذيل.
RECIPES = {
    'ladgha': dict(src='cz', pick=[0, 1, 2, 3], r=[1.0, .98, 1.03, 1.0], af='highpass=f=100,equalizer=f=2600:t=q:w=1:g=2.5', sub=None,
                   click=None, close=.26, gain=.80, tail=dict(len=1.0, lp0=7000, lp1=700, decay=4.2, slap=[(.09, .25)]),
                   tailg=.55, mech='pistol'),
    'dabbour': dict(src='cz', pick=[1, 2, 3, 0], r=[1.30, 1.25, 1.36, 1.28], af='highpass=f=240,equalizer=f=3800:t=q:w=1.2:g=3', sub=None,
                    click=dict(len=.006, hp=6500, amp=.35), close=.12, gain=.62,
                    tail=dict(len=.8, lp0=8000, lp1=900, decay=6, slap=[(.07, .2)]), tailg=.5, mech='pistol_hi'),
    'kaser': dict(src='sks', pick=[0, 1, 2, 3, 4], r=[1.0, 1.02, .99, 1.01, 1.0], af='highpass=f=70,equalizer=f=1800:t=q:w=1:g=2', sub=None,
                  click=None, close=.30, gain=.85, tail=dict(len=1.3, lp0=6000, lp1=500, decay=3.2, slap=[(.12, .3), (.2, .15)]),
                  tailg=.6, mech='rifle'),
    'gabbar': dict(src='sks', pick=[5, 6, 7, 8], r=[.80, .78, .82, .79], af='highpass=f=50,lowpass=f=7500,equalizer=f=140:t=q:w=1:g=3',
                   sub=dict(f0=95, f1=42, len=.16, amp=.45), click=None, close=.32, gain=.95,
                   tail=dict(len=1.5, lp0=4500, lp1=380, decay=2.8, slap=[(.14, .3)]), tailg=.65, mech='heavy'),
    'saqr': dict(src='mosin', pick=[0, 1, 2, 3], r=[.80, .78, .82, .79], af='highpass=f=45,equalizer=f=2200:t=q:w=1:g=2',
                 sub=dict(f0=80, f1=34, len=.28, amp=.5), click=dict(len=.005, hp=4500, amp=.3), close=.6, gain=1.0,
                 tail=dict(len=1.9, lp0=5000, lp1=320, decay=2.1, slap=[(.18, .35), (.31, .2)]), tailg=.75, mech='bolt'),
    # النادرين (صندوق اللوت): بيتحمّلوا مع الموديل النادر بس (rare=True في manifest). M4: أنضف وأحدّ وأقصر من ACR. AK-74M: أخشن (drive) وأتقل وأطول شوية
    'sahm': dict(src='sks', pick=[5, 6, 7, 8], r=[1.20, 1.17, 1.23, 1.19], af='highpass=f=170,equalizer=f=3400:t=q:w=1:g=3,treble=g=3:f=6000', sub=None,
                 click=dict(len=.005, hp=7000, amp=.3), close=.19, gain=.8, tail=dict(len=.9, lp0=8000, lp1=800, decay=5, slap=[(.08, .22)]),
                 tailg=.5, mech='rifle_hi', rare=True),
    'zelzal': dict(src='mosin', pick=[0, 1, 2, 3], r=[1.08, 1.05, 1.10, 1.06], af='highpass=f=60,lowpass=f=6800,equalizer=f=900:t=q:w=1:g=3,equalizer=f=160:t=q:w=1:g=2',
                   sub=dict(f0=105, f1=46, len=.2, amp=.42), click=None, drive=1.8, close=.38, gain=.72,
                   tail=dict(len=1.6, lp0=4800, lp1=400, decay=2.6, slap=[(.15, .32), (.26, .18)]), tailg=.68, mech='rifle_heavy', rare=True),
    'hoga': dict(src='shotty', pick=[0, 0, 0], r=[.90, .84, .96], af='highpass=f=55,equalizer=f=700:t=q:w=1:g=-2',
                 sub=dict(f0=85, f1=36, len=.3, amp=.55), click=None, close=.5, gain=1.0,
                 tail=dict(len=1.4, lp0=4200, lp1=300, decay=3, slap=[(.1, .3)]), tailg=.7, mech='pump'),
}

# مقاطع الميكانيكا: (ملف، من، إلى بالثواني، نغمة، فلتر). المقاطع مراجعة على الموجة والسبكتروجرام (تقرير build).
MECH_SRC = {  # (file, t0, t1)
    'gun_out': ('gunreload1.wav', .05, .46), 'gun_in': ('gunreload1.wav', 1.26, 1.58),
    'ar_out': ('assaultriflereload1.wav', .11, .44), 'ar_in': ('assaultriflereload1.wav', .94, 1.12),
    'ar_bolt': ('assaultriflereload1.wav', 1.14, 1.50),
    'rack': ('Rack.mp3', .58, 1.10), 'cock': ('shotguncock.wav', .02, .47),
    'shell_in': ('Shell in Chamber.mp3', .48, .85), 'shell_fumble': ('First Shell.mp3', .33, .62),
}
MECH = {  # سلاح: {cue: (مصدر، نغمة، فلتر، تغيير تحجيم)}
    'ladgha': {'magOut': ('gun_out', 1.0, 'highpass=f=200', 1), 'magIn': ('gun_in', 1.05, 'highpass=f=200', 1), 'bolt': ('rack', 1.25, 'highpass=f=250', 1)},
    'dabbour': {'magOut': ('gun_out', 1.12, 'highpass=f=250,equalizer=f=3000:t=q:w=1:g=2', 1), 'magIn': ('gun_in', 1.12, 'highpass=f=250', 1), 'bolt': ('rack', 1.12, 'highpass=f=200', 1)},
    'kaser': {'magOut': ('ar_out', 1.0, 'highpass=f=150', 1), 'magIn': ('ar_in', 1.0, 'highpass=f=150', 1), 'bolt': ('ar_bolt', 1.0, 'highpass=f=150', 1)},
    'gabbar': {'magOut': ('gun_out', .78, 'lowpass=f=6000,equalizer=f=250:t=q:w=1:g=3', 1), 'magIn': ('gun_in', .72, 'lowpass=f=6500,equalizer=f=200:t=q:w=1:g=4', 1), 'bolt': ('rack', .8, 'lowpass=f=7000,equalizer=f=250:t=q:w=1:g=3', 1)},
    'saqr': {'magOut': ('ar_out', .88, 'highpass=f=120', 1), 'magIn': ('ar_in', .85, 'highpass=f=120', 1), 'bolt': ('cock', .92, 'highpass=f=100', 1)},
    'sahm': {'magOut': ('ar_out', 1.07, 'highpass=f=220,equalizer=f=3500:t=q:w=1:g=2', 1), 'magIn': ('ar_in', 1.08, 'highpass=f=220', 1), 'bolt': ('rack', 1.18, 'highpass=f=300', 1)},
    'zelzal': {'magOut': ('gun_out', .9, 'highpass=f=100,lowpass=f=7000,equalizer=f=220:t=q:w=1:g=3', 1), 'magIn': ('gun_in', .86, 'highpass=f=100,lowpass=f=7000,equalizer=f=200:t=q:w=1:g=3', 1), 'bolt': ('ar_bolt', .86, 'highpass=f=90,lowpass=f=7500,equalizer=f=250:t=q:w=1:g=3', 1)},
    'hoga': {'magOut': ('shell_fumble', 1.0, 'highpass=f=150', 1), 'magIn': ('shell_in', 1.0, 'highpass=f=150', 1), 'pump': ('cock', 1.0, 'highpass=f=80', 1)},
}


# ---------- أصوات الإصابة (عند اللي ضرب) ----------
# طقّة معدن حقيقية قصيرة (CC0 من تسجيلات التعمير) وفوقها رنين متولّد: جسم = طقّة مكتومة، راس = رنّة أعلى، درع = زجاج خفيف، كسر = زجاج بيتفرفت، قتل = دقّة وسُلّمتين.
def ring(parts, length, seed=0):
    """جمع نغمات بتخمد: (تردد، قوة، زمن الخمود بالثانية)."""
    t = np.arange(int(SR * length)) / SR; r = np.random.default_rng(seed); y = np.zeros(len(t))
    for f, a, d in parts: y += a * np.sin(2 * np.pi * f * t + r.uniform(0, 6.28)) * np.exp(-t / d)
    return y * np.clip(t / .0006, 0, 1)


def glass(n, length, spread, seed, lo=2600, hi=9500):
    """شظايا زجاج: رنّات صغيرة متفرّقة في الوقت، الكبيرة في الأول."""
    r = np.random.default_rng(seed); y = np.zeros(int(SR * length))
    for i in range(n):
        at = 0 if i < 3 else min(length * .8, r.exponential(spread)); f = np.exp(r.uniform(np.log(lo), np.log(hi))); g = np.exp(-at / (spread * 1.6)) * r.uniform(.35, 1)
        x = ring([(f, 1, r.uniform(.012, .05)), (f * r.uniform(1.5, 1.9), .5, .012), (f * 2.76, .25, .008)], .16, seed + i); s = int(at * SR); e = min(len(y), s + len(x)); y[s:e] += x[:e - s] * g
    return y


def hit_sounds(snd):
    tick = cut(load(f'{snd}/reload/gunreload1.wav'), 1.26, 1.58, pre=0, fin=.0004, fout=.02); o = int(np.argmax(np.abs(tick)) - SR * .001); tick = tick[max(0, o):][:int(SR * .05)]
    rack = load(f'{snd}/reload/Rack.mp3'); rack = rack[int(SR * .58):int(SR * 1.1)]; o = int(np.argmax(np.abs(rack)) - SR * .001); rack = rack[max(0, o):][:int(SR * .06)]
    tick, rack = (fade(norm_peak(x, 0), .0003, .03) for x in (tick, rack)); out = {}
    for i, k in enumerate((1.0, .94, 1.06)):
        out[f'body{i + 1}'] = (mix((ff(pitch(tick, 1.25 * k), 'highpass=f=900,lowpass=f=9000'), .8, 0), (ring([(1480 * k, 1, .014), (2260 * k, .7, .010), (3300 * k, .4, .007)], .08, i), .5, 0), (sub_thump(330 * k, 190, .045), .5, 0)), 'lowshelf=f=200:g=-4', -5, 'gunreload1.wav [1.26–1.58]ث ورنين قصير متولّد', 'CC0')
    for i, k in enumerate((1.0, 1.03)):
        out[f'head{i + 1}'] = (mix((ff(pitch(rack, 1.5), 'highpass=f=1800'), .55, 0), (ring([(2490 * k, 1, .085), (3735 * k, .75, .065), (5980 * k, .5, .04), (8120 * k, .3, .022)], .3, 10 + i), .55, 0), (ring([(1245 * k, .5, .03)], .1, 20), .4, 0)), 'highpass=f=500', -4.5, 'Rack.mp3 [0.58–1.1]ث ورنّة متولّدة', 'CC0')
    for i in range(2): out[f'shield{i + 1}'] = (mix((glass(9, .17, .018, 40 + i * 31), .6, 0), (ff(tick, 'highpass=f=3000'), .35, 0)), 'highpass=f=1500', -6, 'زجاج متولّد وطقّة gunreload1.wav', 'CC0')
    out['crack'] = (mix((glass(46, .5, .085, 77, 2000, 9000), .55, 0), (click(.05, 2500, .8, 5), .7, 0), (ring([(620, 1, .03), (940, .7, .025)], .12, 3), .5, 0), (ff(rack, 'highpass=f=1200'), .5, 0)), 'highpass=f=300', -3.5, 'زجاج متولّد وRack.mp3', 'CC0')
    out['kill'] = (mix((sub_thump(170, 52, .22), 1.0, 0), (ff(rack, 'highpass=f=700'), .6, 0), (ring([(1174.7, 1, .07), (2349.3, .5, .05), (3520, .25, .03)], .24, 6), .42, .012), (ring([(1760, 1, .13), (3520, .5, .08), (5274, .25, .04)], .4, 7), .5, .085)), 'highpass=f=45', -3, 'Rack.mp3 ودقّة ونغمتين متولّدين', 'CC0')
    return out


def build_hits(snd, out, man, work=None):
    man['hits'] = {}; print('\n%-9s %6s %7s %7s %7s %8s' % ('hit', 'sec', 'KB', 'pk dB', 'rms dB', 'centroid'))
    for f in glob.glob(os.path.join(out, 'hits', '*.mp3')): os.remove(f)
    for k in [k for k in man['files'] if k.startswith('hits/')]: del man['files'][k]
    for name, (x, af, pk, src, lic) in hit_sounds(snd).items():
        x = norm_peak(soft_limit(norm_peak(fade(trim_tail(ff(x, af), -52), .0003, .015), 0), 1.4), pk); p = f'hits/{name}.mp3'; sz = encode(x, os.path.join(out, p)); kind = name.rstrip('123')
        man['hits'].setdefault(kind, []).append(p); man['files'][p] = dict(LIC_REL, by='SpringySpringo, zer0_sol + ضرب نار', license=lic, derived=src, bytes=sz, dur=round(len(x) / SR, 3), peak_db=round(db(peak(x)), 2), rms_db=round(db(rms(x)), 2), onset_ms=round(onset_ms(x), 2), kind='hit')
        if work: write_wav(x, os.path.join(work, 'wav', name + '.wav'))
        print('%-9s %6.3f %7.1f %7.1f %7.1f %8.0f' % (name, len(x) / SR, sz / 1024, db(peak(x)), db(rms(x)), centroid(x[:int(SR * .12)])))


def finish(out, man):
    man['total_bytes'] = sum(v['bytes'] for v in man['files'].values()); os.makedirs(out, exist_ok=True)
    json.dump(man, open(os.path.join(out, 'manifest.json'), 'w'), ensure_ascii=False, indent=1, sort_keys=True); write_sources(out, man)


def encode(x, path, q=3):
    """MP3 مونو. بنقصّ الـ metadata ونسيب LAME يكتب الـ delay عشان المتصفحات تعوّضه."""
    os.makedirs(os.path.dirname(path), exist_ok=True)
    p = subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-c:a', 'libmp3lame',
                        '-q:a', str(q), '-ar', str(SR), '-ac', '1', '-map_metadata', '-1', path], input=x.astype('<f4').tobytes(), capture_output=True)
    if p.returncode: sys.exit('encode: ' + p.stderr.decode()[:400])
    return os.path.getsize(path)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--zip', default=os.path.expanduser('~/Projects/darb-nar-assets/sounds_source.zip'))
    ap.add_argument('--work', default=None, help='فولدر شغل فاضي خارج المستودع (الافتراضي: tmp جديد)')
    ap.add_argument('--out', default=os.path.join(ROOT, 'assets', 'audio'))
    ap.add_argument('--keep-wav', action='store_true', help='يسيب نسخ wav في work للمراجعة بالصور')
    ap.add_argument('--hits', action='store_true', help='أصوات الإصابة بس')
    a = ap.parse_args()
    work = a.work or tempfile.mkdtemp(prefix='darb-audio-')
    if os.path.abspath(work).startswith(ROOT): sys.exit('فولدر الشغل لازم يبقى خارج المستودع')
    os.makedirs(work, exist_ok=True)
    snd = unpack(a.zip, work); zhash = hashlib.sha256(open(a.zip, 'rb').read()).hexdigest()[:16]
    out = a.out
    if a.hits:
        man = json.load(open(os.path.join(out, 'manifest.json'))); build_hits(snd, out, man, a.keep_wav and work); finish(out, man); return
    for f in glob.glob(os.path.join(out, '**', '*.mp3'), recursive=True): os.remove(f)
    print('1) تقطيع الطلقات من الخام', file=sys.stderr)
    pools = {n: shot_pool(load(f'{snd}/shots/{n}.wav'), n, lo_gap=.5) for n in ('cz', 'sks', 'mosin')}
    # الشوتجن: تسجيل واحد فيه طلقة واحدة بتبدأ عند ~0.12s (قبلها طقطقة تحضير بنقصّها)
    sh = load(f'{snd}/shots/shotty.wav'); pools['shotty'] = [{'t': .12, 'len': len(sh) / SR - .12, 'pk': peak(sh), 'x': cut(sh, .12, len(sh) / SR, pre=.002, fout=.06)}]
    print(f'  shotty: طلقة واحدة، {len(pools["shotty"][0]["x"]) / SR:.2f}ث', file=sys.stderr)
    for k, need in (('cz', 4), ('sks', 9), ('mosin', 4)):
        if len(pools[k]) < need: sys.exit(f'{k}: لقيت {len(pools[k])} طلقة بس والمطلوب {need}. التقطيع اتغيّر؟')
    man = {'built_from': 'sounds_source.zip#' + zhash, 'sr': SR, 'weapons': {}, 'files': {}}
    rep = []
    used = {k: 0 for k in pools}
    for wid, rc in RECIPES.items():
        pool = pools[rc['src']]
        variants = []
        for vi, (pi, r) in enumerate(zip(rc['pick'], rc['r'])):
            x = pool[pi]['x']
            if r != 1: x = pitch(x, r)
            x = ff(x, rc['af'])
            if rc.get('drive'): x = np.tanh(x * rc['drive'] / max(peak(x), 1e-9)) / np.tanh(rc['drive']) * peak(x)   # خشونة: تشبّع ناعم
            x = x[:int(SR * rc['close'])] if len(x) > SR * rc['close'] else x
            parts = [(x, 1.0, 0)]
            if rc['sub']:
                s = rc['sub']; parts.append((sub_thump(s['f0'] * (1 + .03 * (vi - 1)), s['f1'], s['len'], s['amp']), 1.0, 0))
            if rc['click']:
                c = rc['click']; parts.append((click(c['len'], c['hp'], c['amp'], seed=vi + 7), 1.0, 0))
            y = mix(*parts)
            y = fade(trim_tail(y, -50), .0006, .05)
            variants.append(y)
        # توحيد مستوى المتغيرات: RMS أول 120ms متساوي (±0.5dB) وبعدين القمة -1.5dBFS بقصّ ناعم
        ref = np.median([rms(v[:int(SR * .12)]) for v in variants])
        fin = []
        for v in variants:
            v = v * (ref / max(rms(v[:int(SR * .12)]), 1e-9)); v = soft_limit(v, .89); v = norm_peak(v, -2.5); fin.append(v)
        # الذيل البعيد: أول 60ms من متغير 0 ملفوفة مع IR مولّد
        tp = rc['tail']; ir = make_ir(tp['len'], tp['lp0'], tp['lp1'], tp['decay'], seed=zlib.crc32(wid.encode()) % 1000 + 3, slap=tp['slap'])
        tail = fftconv(fin[0][:int(SR * .06)], ir); tail = fade(trim_tail(tail, -60), .02, .25)
        tail = norm_peak(ff(tail, 'highpass=f=40'), -5.5)
        files = {'shot': [], 'tail': None, 'mech': {}}
        for i, v in enumerate(fin):
            p = f'weapons/{wid}_shot{i + 1}.mp3'; sz = encode(v, os.path.join(out, p))
            files['shot'].append(p)
            lic = LIC_SHOTS | {'derived': f'{rc["src"]}.wav طلقة #{rc["pick"][i] + 1}، نغمة×{rc["r"][i]}، فلتر وطبقات'}
            man['files'][p] = dict(lic, bytes=sz, dur=round(len(v) / SR, 3), peak_db=round(db(peak(v)), 2), rms_db=round(db(rms(v)), 2), onset_ms=round(onset_ms(v), 2), kind='shot')
            if a.keep_wav: write_wav(v, os.path.join(work, 'wav', p.replace('.mp3', '.wav')))
            rep.append((wid, f'shot{i + 1}', len(v) / SR, sz, db(peak(v)), db(rms(v)), centroid(v[:int(SR * .1)])))
        p = f'weapons/{wid}_tail.mp3'; sz = encode(tail, os.path.join(out, p)); files['tail'] = p
        man['files'][p] = dict(LIC_SHOTS | {'derived': 'ذيل مولّد: أول 60ms من الطلقة ملفوفة مع IR مولّد'}, bytes=sz, dur=round(len(tail) / SR, 3),
                               peak_db=round(db(peak(tail)), 2), rms_db=round(db(rms(tail)), 2), onset_ms=round(onset_ms(tail), 2), kind='tail')
        rep.append((wid, 'tail', len(tail) / SR, sz, db(peak(tail)), db(rms(tail)), centroid(tail)))
        # ميكانيكا
        for cue, (src, r, af, _) in MECH[wid].items():
            f, t0, t1 = MECH_SRC[src]; x = load(f'{snd}/reload/{f}'); x = cut(x, t0, t1, pre=0, fin=.0015, fout=.04)
            if r != 1: x = pitch(x, r)
            x = ff(x, af); x = trim_tail(x, -45); x = soft_limit(norm_peak(x, -4.0), .89)
            x = fade(x, .001, .03)
            p = f'weapons/{wid}_{cue}.mp3'; sz = encode(x, os.path.join(out, p)); files['mech'][cue] = p
            man['files'][p] = dict(LIC_REL, derived=f'{f} [{t0}–{t1}]ث، نغمة×{r}', bytes=sz, dur=round(len(x) / SR, 3),
                                   peak_db=round(db(peak(x)), 2), rms_db=round(db(rms(x)), 2), onset_ms=round(onset_ms(x), 2), kind='mech')
            rep.append((wid, cue, len(x) / SR, sz, db(peak(x)), db(rms(x)), centroid(x)))
        # alias: لو مفيش pump نخليه bolt والعكس
        m = files['mech']
        if 'pump' not in m and 'bolt' in m: m['pump'] = m['bolt']
        if 'bolt' not in m and 'pump' in m: m['bolt'] = m['pump']
        man['weapons'][wid] = dict(files, gain=rc['gain'], tailGain=rc['tailg'], close=rc['close'], **({'rare': True} if rc.get('rare') else {}))
    build_hits(snd, out, man, a.keep_wav and work); finish(out, man)
    # جدول التقرير
    print('\n%-8s %-8s %6s %7s %7s %7s %8s' % ('weapon', 'file', 'sec', 'KB', 'pk dB', 'rms dB', 'centroid'))
    for w, n, d, b, pk, rm, c in rep: print('%-8s %-8s %6.3f %7.1f %7.1f %7.1f %8.0f' % (w, n, d, b / 1024, pk, rm, c))
    print(f'\nالمجموع: {len(man["files"])} ملف، {man["total_bytes"] / 1024:.0f} KB (الميزانية 1536 KB)')
    if man['total_bytes'] > 1.5 * 1024 * 1024: sys.exit('الحجم عدّى الميزانية')


def write_wav(x, path):
    import wave
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with wave.open(path, 'wb') as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.clip(x, -1, 1) * 32767).astype('<i2').tobytes())


def write_sources(out, man):
    L = ['# مصادر ورخص الأصوات', '',
         'كل الملفات هنا اتولّدت بـ`python3 tools/audio/build.py` من `sounds_source.zip` (قراءة بس). الأصوات **اتعدّلت** (قطع، نغمة، فلاتر، طبقات مولّدة، توحيد مستوى).', '',
         '| المصدر | الرخصة | الاسم اللي لازم يتكتب |', '|---|---|---|',
         '| shots/cz, sks, mosin, shotty | CC BY 3.0 | Vincent Sevedge, https://opengameart.org/content/gunshot-sounds (الأصوات اتعدّلت) |',
         '| reload/* (ومنها طقّة أصوات الإصابة hits/*) | CC0 | مش مطلوب (SpringySpringo, zer0_sol) |',
         '| رنين وزجاج ودقّات أصوات الإصابة hits/* | بتاعتنا | متولّدة في tools/audio/build.py |',
         '| أصوات الرجوع والصفير والفلاش ونبض القلب والكتم والانفجار | بتاعتنا | متولّدة بالكود في js/audio.js |', '',
         '| الملف | النوع | الرخصة | من إيه | المدة | الحجم |', '|---|---|---|---|---|---|']
    for p, v in sorted(man['files'].items()):
        L.append(f'| {p} | {v["kind"]} | {v["license"]} | {v["derived"]} | {v["dur"]}s | {v["bytes"]}B |')
    open(os.path.join(out, 'SOURCES.md'), 'w').write('\n'.join(L) + '\n')


if __name__ == '__main__': main()
