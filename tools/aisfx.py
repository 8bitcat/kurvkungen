"""KURVKUNGEN — bilarnas och alla effekters ljud med Stable Audio Open 1.0 (lokalt på grafikkortet, inga nycklar).
Carl 2026-12-12: «skapa ai ljud för bilarna och resten av ljudeffekterna och lägg ett artefact». Förlaga:
D:/GamesProjects/ai-ljud/gen_sea_sfx.py.

  D:/GamesProjects/ai-ljud/venv/Scripts/python.exe tools/aisfx.py            alla som saknas
  ... tools/aisfx.py crash boom                                               bara de namngivna
  --n 3  varianter, --steg 100  diffusionssteg, --fran 4  första variantnumret (nytt frö)

Låset D:/GamesProjects/_lock/heavy.lock tas per ljud och släpps mellan ljuden (ai-ljud/DELA-GRAFIKKORTET.md);
lågprioritet och RAM-vakt i skriptet. Namnen följer sfx()-fallen i js/audio.js; L_<namn> är loopar (motorerna
spelas i jämnt varvtal och tonhöjden styrs av spelet).
Licens: Stability AI Community License — fritt kommersiellt bruk under 1 MUSD i årsintäkter; ljuden är våra.
"""
import os
import sys
import json
import time

import soundfile as sf
import torch
from diffusers import StableAudioPipeline

ROT = os.path.dirname(os.path.abspath(__file__))
UT = os.path.join(ROT, "out", "aisfx", "raw")
NEG = "low quality, music, melody, speech, voice, talking, singing, distorted, muffled, reverb tail, silence"
NEG_MUS = "low quality, speech, voice, talking, singing, vocals, distorted, muffled, out of tune, drums, noise"
NEG_LOOP = "low quality, music, speech, voice, sudden loud hits, fade in, fade out, silence, revving up, revving down, gear change"
ARK = "punchy arcade racing video game sound effect"
UI = "bright short arcade racing game user interface sound"

# namn: (prompt, sekunder att generera, negativ)
LJUD = {
    # --- start och mål ---
    "count": (f"{UI}, single countdown beep, clean electronic start light beep, one note", 1, NEG_MUS),
    "go": (f"{UI}, start signal, higher bright electronic beep with a short energetic whoosh, GO", 2, NEG_MUS),
    "light": ("Race start light switching on, single electric relay clunk with a short low beep", 1, NEG_MUS),
    "lap": (f"{UI}, new lap chime, two quick rising bright synth notes", 1, NEG_MUS),
    "final": (f"{UI}, final lap alert, four fast rising bright synth notes, urgent and exciting", 2, NEG_MUS),
    "finish": ("Racing game finish line fanfare, short triumphant rising synth brass jingle, victory, arcade", 3, NEG_MUS),
    # --- meny och butik ---
    "menu": (f"{UI}, tiny soft click tick when moving between menu items", 1, NEG_MUS),
    "ok": (f"{UI}, confirm selection, two quick rising bright blips, positive", 1, NEG_MUS),
    "back": (f"{UI}, cancel, short soft falling blip", 1, NEG_MUS),
    "buy": ("Buying an upgrade in a game shop, cash register cha-ching with bright rising coin chime", 2, NEG_MUS),
    "deny": (f"{UI}, error, short low buzzer, not allowed", 1, NEG_MUS),
    # --- plock på banan ---
    "pick": (f"{ARK}, item pickup, three quick bright rising chimes, power-up collected", 1, NEG_MUS),
    "cash": (f"{ARK}, coins collected, bright metallic coin clink and sparkle", 1, NEG_MUS),
    "repair": (f"{ARK}, car repaired, quick wrench ratchet and rising bright power-up sweep", 2, NEG_MUS),
    # --- bilarna ---
    "crash": ("Two cars crashing into each other, heavy metal crunch and car body impact, close up", 2, NEG),
    "bump": ("Car lightly bumping into a barrier, short dull metal and rubber thump, close up", 1, NEG),
    "scrape": ("Car scraping along a metal guard rail, short harsh metal grinding screech", 1, NEG),
    "nitro": ("Car nitro boost, loud whoosh of gas ignition with a rising turbo blast and engine roar", 2, NEG),
    "boom": ("Car exploding, big powerful explosion with metal debris and fire", 3, NEG),
    "land": ("Car landing hard on the road after a jump, heavy suspension thud and tyre squeal", 1, NEG),
    "airgun": ("Formula one pit stop, pneumatic wheel gun rattling fast, impact wrench zip zip", 2, NEG),
    "horn": ("Car horn honk, short double beep beep of a small car", 1, NEG),
    "splash": ("Car driving into a lake, big heavy water splash", 2, NEG),
    "fell": ("Heavy truck smashing through a tree, wood cracking and snapping, tree falling with leaves rustling", 2, NEG),
    # --- vapen och fällor ---
    "gun": ("Single shot from a car mounted machine gun, short sharp gunshot, arcade", 1, NEG),
    "missile": ("Rocket missile launching from a car, fast whoosh with burning rocket hiss", 2, NEG),
    "cannon": ("Big cannon firing, deep heavy boom with a blast of air", 2, NEG),
    "laser": (f"{ARK}, single sci-fi laser blaster shot, short zap pew", 1, NEG_MUS),
    "flame": ("Flamethrower burst, short roaring whoosh of fire", 1, NEG),
    "zap": ("Electric shock hitting a car, loud crackling electric zap and engine sputtering out", 2, NEG),
    "spike": ("Car tyre bursting on a spike strip, loud bang of a tyre popping and air hissing out", 2, NEG),
    "glue": ("Car wheels driving into sticky glue, thick gooey squelch and stretching sticky sound", 2, NEG),
    "oil": ("Car sliding on an oil slick, tyres skidding and squealing out of control", 2, NEG),
    "drop": ("Dropping a mine from the back of a car, small metal object clanking onto asphalt", 1, NEG),
    "cone": ("Car knocking over a plastic traffic cone, hollow plastic thunk and cone tumbling", 1, NEG),
    "hit": ("Bullet hitting a car body, short sharp metal ping ricochet", 1, NEG),
    # --- djuren ---
    "splat": ("Cartoon squash, small soft wet splat when running over something, comedic", 1, NEG),
    "animalhit": ("Car hitting a sheep, dull thump and a surprised sheep bleat, comedic", 1, NEG),
    "moose": ("Car crashing into a moose, very heavy body thud with metal crunch and glass", 2, NEG),
    "thud": ("Heavy soft body landing on grass, dull thud", 1, NEG),
    # --- loopar: motorer i jämnt varvtal (spelet styr tonhöjden) och däckskrik ---
    "L_motor": ("Sports car engine running at a steady constant medium rpm, continuous exhaust drone, "
                "no revving, recorded behind the car", 8, NEG_LOOP),
    "L_motor_v8": ("Big American V8 muscle car engine at steady constant rpm, deep rumbling continuous exhaust, "
                   "no revving", 8, NEG_LOOP),
    "L_motor_f1": ("Formula one race car V10 engine at steady constant high rpm, continuous screaming engine, "
                   "no gear changes", 8, NEG_LOOP),
    "L_motor_tung": ("Big diesel truck engine at steady constant rpm, continuous heavy clattering rumble, "
                     "no revving", 8, NEG_LOOP),
    "L_skrik": ("Car tyres screeching continuously while drifting on asphalt, steady tyre squeal", 6, NEG_LOOP),
}

LAS = r"D:\GamesProjects\_lock\heavy.lock"   # delat: DELA-GRAFIKKORTET.md – tas PER LJUD, släpps mellan ljuden


def lagprio():
    try:
        import ctypes
        k = ctypes.windll.kernel32
        k.SetPriorityClass(k.GetCurrentProcess(), 0x4000)   # BelowNormal
    except Exception:
        pass


def ram_gb():
    try:
        import psutil
        return psutil.Process().memory_info().rss / 1024 ** 3
    except Exception:
        return 0.0


def pid_lever(pid):
    try:
        import psutil
        return psutil.pid_exists(int(pid))
    except Exception:
        return True


def las():
    os.makedirs(os.path.dirname(LAS), exist_ok=True)
    w = 0
    while True:
        try:
            fd = os.open(LAS, os.O_CREAT | os.O_EXCL | os.O_WRONLY)
            with os.fdopen(fd, "w") as f:
                json.dump({"pid": os.getpid(), "label": "kurvkungen sfx (stable audio)", "t": time.time()}, f)
            return
        except FileExistsError:
            try:
                info = json.load(open(LAS))
                if time.time() - info.get("t", 0) > 3 * 3600 or not pid_lever(info.get("pid", 0)):
                    os.remove(LAS)
                    continue
            except Exception:
                pass
            if w % 600 == 0:
                print(f"väntar på låset {w // 600} min", flush=True)
            time.sleep(0.1)
            w += 1


def las_upp():
    try:
        if json.load(open(LAS)).get("pid") == os.getpid():
            os.remove(LAS)
    except Exception:
        pass


def main():
    lagprio()
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    n = int(sys.argv[sys.argv.index("--n") + 1]) if "--n" in sys.argv else 3
    steg = int(sys.argv[sys.argv.index("--steg") + 1]) if "--steg" in sys.argv else 100
    fran = int(sys.argv[sys.argv.index("--fran") + 1]) if "--fran" in sys.argv else 1
    args = [a for a in args if not a.isdigit()]
    okand = [a for a in args if a not in LJUD]
    if okand:
        sys.exit("Okända ljud: " + ", ".join(okand))
    namn = args or list(LJUD)
    os.makedirs(UT, exist_ok=True)
    pipe = StableAudioPipeline.from_pretrained("stabilityai/stable-audio-open-1.0", torch_dtype=torch.float16)
    pipe.enable_model_cpu_offload()
    pipe.set_progress_bar_config(disable=True)
    sr = pipe.vae.sampling_rate
    lp = os.path.join(UT, "ljud.json")
    logg = json.load(open(lp, encoding="utf-8")) if os.path.exists(lp) else {}
    for nm in namn:
        if all(os.path.exists(os.path.join(UT, f"{nm}_{fran + k}.wav")) for k in range(n)):
            continue
        prompt, gen, neg = LJUD[nm]
        seed = 4200 + sum(map(ord, nm)) * 7 + (0 if fran == 1 else 7919 * fran)
        las()
        try:
            for k in range(n):
                g = torch.Generator("cpu").manual_seed(seed + 31 * k)
                x = pipe(prompt, negative_prompt=neg, num_inference_steps=steg, audio_end_in_s=float(max(gen, 1.5)),
                         num_waveforms_per_prompt=1, generator=g).audios[0].float().cpu().numpy()
                sf.write(os.path.join(UT, f"{nm}_{fran + k}.wav"), x[:, : int(max(gen, 1.5) * sr)].T, sr, subtype="FLOAT")
            torch.cuda.empty_cache()
        finally:
            las_upp()
        print("ok", nm, f"RAM {ram_gb():.1f} GB", flush=True)
        e = logg.get(nm, {})
        e.update({"modell": "stabilityai/stable-audio-open-1.0", "prompt": prompt, "negativ": neg, "sek": gen, "steg": steg})
        e.setdefault("frön", {})[f"{fran}-{fran + n - 1}"] = seed
        logg[nm] = e
        with open(lp, "w", encoding="utf-8") as f:
            json.dump(logg, f, ensure_ascii=False, indent=1)
        if ram_gb() > 7:
            print("för mycket RAM, avbryter (kör igen så fortsätter den där den slutade)", flush=True)
            sys.exit(4)
        time.sleep(5)
    print("ALLA KLARA", flush=True)


if __name__ == "__main__":
    main()
