# «سماء» improvement 1: calibrate the Moroccan rete (Smithsonian NMAH-77-12008, 1504) so it turns with the sidereal time
# and its pointers fall on today's stars; and test the Persian one (NMAH-78-1427, 1656) the same way.
#   python3 calibrate-rete.py <recut.json> <maghribi-tips.json> <khalil-tips.json> <hygdata_v41.csv> [out.json]
# The steps (the numbers in the README of relay/w1/0072-review-queue/sky-0072/app-build/):
#  1. The rete's centre and outer rim: circles fitted to the rim's inner and outer edges (mask.py, ecl2.py).
#  2. The ecliptic ring: a circle fitted to its outer edge. In the astrolabe's projection the ecliptic's centre lies
#     toward right ascension 18h from the pole: this gives the rete's orientation with no star at all.
#  3. The pointers' tips: the sharpest ends of the brass (tips.py), then the ones whose star is plain (Altair, Vega,
#     Rigel, Deneb, Aldebaran, Alphecca, Spica, Arcturus) paired by hand on the overlay with the ecliptic's orientation.
#  4. A least-squares fit of the rotation and of the Capricorn radius to those pairs, for the stars of 2026 (precessed
#     from J2000, IAU 1976): the rete then shows today's sky. Each pointer's error in degrees on the sky is written.
#  The Persian rete's pointers match no better than chance under its ecliptic's orientation (and a free fit puts RA 18h
#  opposite its ecliptic ring), so it is written `working: false`: it stays decorative, it does not turn.
import sys, json, csv, numpy as np
recut, mt, kt, hyg = sys.argv[1:5]
out = sys.argv[5] if len(sys.argv) > 5 else 'rete-calibration.json'
R = json.load(open(recut))
EPS = 23.44; TC = np.tan(np.radians((90 + EPS) / 2))
def precess(ra, dec, year):
    T = (year - 2000) / 100.0
    z = (2306.2181 * T + 1.09468 * T * T + 0.018203 * T ** 3) / 3600; zt = (2306.2181 * T + 0.30188 * T * T + 0.017998 * T ** 3) / 3600; th = (2004.3109 * T - 0.42665 * T * T - 0.041833 * T ** 3) / 3600
    z, zt, th = np.radians([z, zt, th]); a, d = np.radians(ra), np.radians(dec)
    A = np.cos(d) * np.sin(a + zt); B = np.cos(th) * np.cos(d) * np.cos(a + zt) - np.sin(th) * np.sin(d); C = np.sin(th) * np.cos(d) * np.cos(a + zt) + np.cos(th) * np.sin(d)
    return float(np.degrees(np.arctan2(A, B) + z) % 360), float(np.degrees(np.arcsin(C)))
HIP = {'Altair': 97649, 'Vega': 91262, 'Rigel': 24436, 'Deneb': 102098, 'Aldebaran': 21421, 'Alphecca': 76267, 'Spica': 65474, 'Arcturus': 69673}
pos = {}
for r in csv.DictReader(open(hyg)):
    if r['hip'] and int(r['hip']) in HIP.values(): pos[int(r['hip'])] = (float(r['ra']) * 15, float(r['dec']))
# tips (in the crop of recut.py's first pass) → the recut image
BOX = {'maghribi': (290, 1960), 'khalil': (100, 640)}
def tips_of(name, path):
    j = R[name]; b = BOX[name]
    return [(t[0] + b[0] - j['crop'][0], t[1] + b[1] - j['crop'][1]) for t in json.load(open(path))]
PAIRS = {'Altair': 13, 'Vega': 9, 'Rigel': 11, 'Deneb': 7, 'Aldebaran': 21, 'Alphecca': 15, 'Spica': 12, 'Arcturus': 16}
def sep(a1, d1, a2, d2):
    a1, d1, a2, d2 = map(np.radians, (a1, d1, a2, d2)); return float(np.degrees(np.arccos(np.clip(np.sin(d1) * np.sin(d2) + np.cos(d1) * np.cos(d2) * np.cos(a1 - a2), -1, 1))))
def fit(j, P, year):
    cx, cy = j['cx'], j['cy']; dir18 = np.degrees(np.arctan2(j['ecl']['cy'] - cy, j['ecl']['cx'] - cx)); th0 = dir18 + 270
    S = {k: precess(*pos[HIP[k]], year) for k in P}
    best = None
    for rc in np.arange(360, 440, 0.25):
        req = rc / TC
        for th in np.arange(th0 - 15, th0 + 15, 0.05):
            e = 0
            for k, (x, y) in P.items():
                ra, de = S[k]; r = req * np.tan(np.radians((90 - de) / 2)); a = np.radians(th - ra); e += (cx + r * np.cos(a) - x) ** 2 + (cy + r * np.sin(a) - y) ** 2
            if best is None or e < best[0]: best = (e, rc, th)
    e, rc, th = best
    def inv(x, y, th, rc):
        req = rc / TC; r = np.hypot(x - cx, y - cy); return (th - np.degrees(np.arctan2(y - cy, x - cx))) % 360, 90 - 2 * np.degrees(np.arctan(r / req))
    errs = {k: round(sep(*inv(x, y, th, rc), *S[k]), 2) for k, (x, y) in P.items()}
    prior = {k: round(sep(*inv(x, y, th0, j['rimOuter']), *S[k]), 2) for k, (x, y) in P.items()}
    return dict(rcap=round(float(rc), 2), th=round(float(th), 3), th_ecliptic=round(float(th0), 3), rms_px=round(float(np.sqrt(e / len(P))), 2), err_deg=errs, err_deg_ecliptic_only=prior)
mtips = tips_of('maghribi', mt)
P = {k: mtips[i] for k, i in PAIRS.items()}
f1504 = fit(R['maghribi'], P, 1504); f2026 = fit(R['maghribi'], P, 2026)
jm, jk = R['maghribi'], R['khalil']
cal = {
    'about': 'scripts/sky/calibrate-rete.py; image angle of a star = th - RA (degrees from +x, y down), r = rcap/tan((90+23.44)/2) * tan((90-dec)/2)',
    'maghribi': dict(file='rete-maghribi.webp', w=jm['crop'][2], h=jm['crop'][3], cx=round(jm['cx'], 2), cy=round(jm['cy'], 2), rcap=f2026['rcap'], th=f2026['th'], working=True,
                     rimOuter=round(jm['rimOuter'], 2), epoch=2026, fit1504=f1504, fit2026=f2026,
                     pointers=[dict(star=k, hip=HIP[k], tip=[round(P[k][0], 1), round(P[k][1], 1)]) for k in PAIRS]),
    'khalil': dict(file='rete-khalil.webp', w=jk['crop'][2], h=jk['crop'][3], cx=round(jk['cx'], 2), cy=round(jk['cy'], 2), rcap=round(jk['rimOuter'], 2),
                   th=round(float(np.degrees(np.arctan2(jk['ecl']['cy'] - jk['cy'], jk['ecl']['cx'] - jk['cx'])) + 270), 3), working=False,
                   note='its pointers match no better than chance under its ecliptic ring\'s orientation: decorative, it does not turn'),
}
json.dump(cal, open(out, 'w'), indent=1)
print(json.dumps({k: cal['maghribi'][k] for k in ('rcap', 'th', 'fit1504', 'fit2026')}, indent=1))
