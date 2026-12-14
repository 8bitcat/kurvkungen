"""KURVKUNGEN – efterbehandling, mått/spektrogram och kodning av AI-ljudeffekterna (tools/aisfx.py). Ingen GPU.
Förlaga: D:/GamesProjects/ai-ljud/santa_valj.py.

  PY=D:/GamesProjects/ai-ljud/venv-ace/Scripts/python.exe
  $PY tools/sfx_valj.py analys [namn ...]      tools/out/aisfx/raw → proc/ + matt.json + ark_*.png
  $PY tools/sfx_valj.py koda crash=2 boom=1 …   valda varianter → audio/sfx/<namn>.m4a (+ audio/sfx/val.json)

Motorslingorna (L_*) är inte med: tonhöjden styrs av spelet, de syntas i js/audio.js tills Carl lyssnat.
"""
import os
import sys
import json
import glob
import shutil
import subprocess

import numpy as np
import soundfile as sf
from scipy.signal import butter, sosfiltfilt, stft

KK = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BAS = os.path.join(KK, "tools", "out", "aisfx")
RAW, PROC = os.path.join(BAS, "raw"), os.path.join(BAS, "proc")
UT = os.path.join(KK, "audio", "sfx")
FFMPEG = shutil.which("ffmpeg") or (r"C:\Users\palss\AppData\Local\Microsoft\WinGet\Packages\Gyan.FFmpeg_Microsoft"
                                     r".Winget.Source_8wekyb3d8bbwe\ffmpeg-9.0.1-full_build\bin\ffmpeg.exe")

# namn: längsta längd i s (efter trim)
LANGD = {
    "count": 0.45, "go": 0.9, "light": 0.5, "lap": 0.7, "final": 1.1, "finish": 2.6,
    "menu": 0.15, "ok": 0.4, "back": 0.35, "buy": 1.0, "deny": 0.45,
    "pick": 0.7, "cash": 0.7, "repair": 1.1,
    "crash": 1.0, "bump": 0.45, "scrape": 0.5, "nitro": 1.5, "boom": 2.0, "land": 0.55, "airgun": 1.1,
    "horn": 0.7, "splash": 1.5, "fell": 1.6,
    "gun": 0.25, "missile": 1.1, "cannon": 1.3, "laser": 0.3, "flame": 0.45, "zap": 1.0, "spike": 1.0,
    "glue": 0.8, "oil": 1.2, "drop": 0.5, "cone": 0.5, "hit": 0.25,
    "splat": 0.45, "animalhit": 0.7, "moose": 1.1, "thud": 0.4,
}
TOPP = 10 ** (-1 / 20)


def hp(x, sr, f=40):
    return sosfiltfilt(butter(2, f, "highpass", fs=sr, output="sos"), x)


def env_db(x, sr, w=0.01):
    n = int(w * sr)
    m = len(x) // n
    e = np.sqrt(np.mean(x[: m * n].reshape(m, n) ** 2, axis=1) + 1e-12)
    return 20 * np.log10(e + 1e-12), n


def behandla(x, sr, maxs):
    x = x.astype(np.float64)
    x = x.mean(axis=1) if x.ndim == 2 else x
    x = hp(x - x.mean(), sr)
    thr = 0.10 * np.max(np.abs(x))          # anslaget direkt: ingen fördröjning i spelet
    i = int(np.argmax(np.abs(x) > thr))
    x = x[max(0, i - int(0.004 * sr)):]
    e, n = env_db(x, sr)
    live = np.where(e > e.max() - 42)[0]
    end = min(len(x), (live[-1] + 1) * n if len(live) else len(x), int(maxs * sr))
    pk = int(np.argmax(e))
    tyst = e < e.max() - 35
    run = 0
    for j in range(pk, len(e)):              # sluta vid första tystnaden efter huvudhändelsen
        run = run + 1 if tyst[j] else 0
        if run * n >= 0.12 * sr:
            end = min(end, (j - run + 1) * n + int(0.03 * sr))
            break
    y = x[:end].copy()
    f = int(min(0.15, 0.3 * end / sr) * sr)
    if f > 1:
        y[-f:] *= np.cos(np.linspace(0, np.pi / 2, f)) ** 2
    fi = int(0.002 * sr)
    y[:fi] *= np.linspace(0, 1, fi)
    m = np.max(np.abs(y)) or 1.0
    return (y / m * TOPP).astype(np.float32)


def matt(raw, y, sr):
    r = raw.mean(axis=1) if raw.ndim == 2 else raw
    f, t, Z = stft(y, sr, nperseg=1024)
    P = np.abs(Z) ** 2 + 1e-12
    flat = float(np.median(np.exp(np.mean(np.log(P), axis=0)) / np.mean(P, axis=0)))
    cent = float(np.median(np.sum(f[:, None] * P, axis=0) / np.sum(P, axis=0)))
    e2, _ = env_db(y, sr, 0.01)
    return {"sek": round(len(y) / sr, 3), "klipp": int(np.sum(np.abs(r) > 0.99)),
            "rms_db": round(float(20 * np.log10(np.sqrt(np.mean(y ** 2)) + 1e-9)), 1),
            "platthet": round(flat, 3), "centroid_hz": int(cent),
            "anslag": int(np.sum((np.diff(e2) > 8) & (e2[1:] > e2.max() - 25))),
            "tyst_andel": round(float(np.mean(e2 < e2.max() - 40)), 2)}


def ark(namn, filer, png):
    import matplotlib
    matplotlib.use("Agg")
    import matplotlib.pyplot as plt
    kol = max(len(v) for v in filer.values())
    fig, ax = plt.subplots(len(namn), kol, figsize=(3.2 * kol, 1.9 * len(namn)), squeeze=False)
    for i, nm in enumerate(namn):
        for j in range(kol):
            a = ax[i][j]
            a.set_xticks([]); a.set_yticks([])
            if j >= len(filer[nm]):
                a.axis("off"); continue
            p, d = filer[nm][j]
            y, sr = sf.read(p)
            f, t, Z = stft(y, sr, nperseg=512)
            a.pcolormesh(t, f / 1000, 20 * np.log10(np.abs(Z) + 1e-6), vmin=-90, vmax=-10, cmap="magma", shading="auto")
            a.set_ylim(0, 16)
            a.set_title(f"{os.path.basename(p)[:-4]} {d['sek']}s an{d['anslag']} c{d['centroid_hz']} "
                        f"fl{d['platthet']} k{d['klipp']}", fontsize=7)
    fig.tight_layout()
    fig.savefig(png, dpi=70)
    plt.close(fig)


def analys(bara=()):
    os.makedirs(PROC, exist_ok=True)
    alla, filer = {}, {}
    for p in sorted(glob.glob(os.path.join(RAW, "*.wav"))):
        b = os.path.basename(p)[:-4]
        nm, k = b.rsplit("_", 1)
        if nm not in LANGD or (bara and nm not in bara):
            continue
        raw, sr = sf.read(p)
        y = behandla(raw, sr, LANGD[nm])
        q = os.path.join(PROC, b + ".wav")
        sf.write(q, y, sr, subtype="PCM_16")
        alla[b] = d = matt(raw, y, sr)
        filer.setdefault(nm, []).append((q, d))
    json.dump(alla, open(os.path.join(BAS, "matt.json"), "w"), indent=1)
    namn = [n for n in LANGD if n in filer]
    for s in range(0, len(namn), 8):
        ark(namn[s: s + 8], filer, os.path.join(BAS, f"ark_{s // 8 + 1}.png"))
    for b, d in alla.items():
        print(b, d)


def koda(par):
    os.makedirs(UT, exist_ok=True)
    vp = os.path.join(UT, "val.json")
    val = json.load(open(vp)) if os.path.exists(vp) else {}
    info = json.load(open(os.path.join(RAW, "ljud.json")))
    for s in par:
        nm, k = s.split("=")
        dst = os.path.join(UT, f"{nm}.m4a")
        subprocess.run([FFMPEG, "-y", "-hide_banner", "-loglevel", "error", "-i", os.path.join(PROC, f"{nm}_{k}.wav"),
                        "-ac", "1", "-c:a", "aac", "-b:a", "96k" if nm in ("finish", "boom") else "72k",
                        "-movflags", "+faststart", dst], check=True)
        val[nm] = {"variant": int(k), "prompt": info.get(nm, {}).get("prompt"), "byte": os.path.getsize(dst)}
        print(nm, k, os.path.getsize(dst), "byte")
    json.dump(dict(sorted(val.items())), open(vp, "w"), indent=1, ensure_ascii=False)


if __name__ == "__main__":
    c = sys.argv[1] if len(sys.argv) > 1 else ""
    if c == "analys":
        analys(tuple(sys.argv[2:]))
    elif c == "koda":
        koda(sys.argv[2:])
    else:
        print(__doc__)
