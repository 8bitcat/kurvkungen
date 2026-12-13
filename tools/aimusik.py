# Musikförslag med lokal AI: ACE-Step 1.5 turbo (Apache 2.0, får användas kommersiellt) via ComfyUI:s API.
# Starta ComfyUI först (se project-minnet), sedan:
#   python tools/aimusik.py [utmapp] [--bara 1,5,7] [--sek 60]
# Varje förslag blir <utmapp>/<nr>-<namn>.mp3. Stilen beskrivs i ord, utan att be om någon befintlig låt.
import json, os, sys, time, urllib.request, shutil

HOST = 'http://127.0.0.1:8188'
ut = sys.argv[1] if len(sys.argv) > 1 and not sys.argv[1].startswith('--') else 'tools/out/aimusik'
arg = lambda n, d: sys.argv[sys.argv.index(n) + 1] if n in sys.argv else d
SEK = float(arg('--sek', 60))
BARA = set(int(x) for x in arg('--bara', '').split(',') if x)
os.makedirs(ut, exist_ok=True)

INSTR = 'instrumental, no vocals, video game soundtrack, loopable'
FORSLAG = [
    (1, 'nes-hjalte', 150, 'E minor', 'NES 8-bit chiptune action stage theme, heroic and determined, fast square wave pulse lead melody, rapid triangle wave bassline in driving eighth notes, noise channel drums, bright arpeggios, energetic robot platformer, retro Famicom sound'),
    (2, 'nes-fastning', 168, 'A minor', 'NES 8-bit chiptune fortress stage, intense and dramatic, soaring pulse wave lead with vibrato, galloping triangle bass, fast noise snare fills, minor key, final level energy, retro console'),
    (3, 'nes-boss', 176, 'D minor', '8-bit chiptune boss battle, urgent and aggressive, fast arpeggiated square waves, pounding triangle bass, rapid noise drums, dramatic minor key, retro NES'),
    (4, 'nes-sol', 156, 'C major', 'upbeat 8-bit NES chiptune stage theme, optimistic heroic melody, catchy square wave lead, bouncy triangle bass, crisp noise percussion, fast tempo, retro platformer'),
    (5, 'elektro-hopp', 140, 'F minor', 'energetic electro chiptune dance track, 8-bit square leads over punchy electronic drums, sidechained synth chords, big build-ups and drops, rhythm game music, fast and hype'),
    (6, 'elektro-studs', 128, 'G minor', 'bouncy electro house with 8-bit chiptune lead, catchy synth hook, four-on-the-floor kick, sidechain pump, glitchy arpeggios, upbeat rhythm game'),
    (7, 'dnb-chip', 174, 'E minor', 'drum and bass with chiptune melodies, fast breakbeats, deep reese bass, 8-bit square wave lead, high energy, racing speed'),
    (8, 'dubstep-chip', 140, 'C minor', 'chiptune dubstep hybrid, 8-bit arpeggios and square leads, heavy wobble bass drop, punchy drums, energetic rhythm game music'),
    (9, 'eurobeat-chip', 155, 'B minor', 'eurobeat arcade racing music with chiptune synths, fast driving beat, octave bassline, catchy synth lead, high speed racing energy'),
    (10, 'synthwave-fart', 145, 'F# minor', 'fast synthwave arcade racing theme, retro 80s synths with 8-bit chiptune lead, driving arpeggiated bass, gated drums, night highway speed'),
    (11, 'gotisk-chip', 165, 'D minor', 'gothic 8-bit chiptune castle theme, dramatic harmonic minor melody, fast pulse wave arpeggios like a harpsichord, galloping bass, retro horror action game'),
    (12, 'hardcore-chip', 170, 'F# minor', 'happy hardcore chiptune, very fast euphoric 8-bit melody, pounding kick, bright square wave arpeggios, energetic arcade music'),
]
# Omgång 2 (Carl: «gå mer mot geometry dash-låtarna»): 2010-talets Newgrounds-elektro för rytmspel –
# ljusa sågtandsleads, sidechain-pump, stora drops, 8-bitarsinslag. Fyra stilar × fyra frön.
GD_STILAR = [
    ('electro', 128, ['A minor', 'C major', 'F minor', 'G major'], 'electro house, complextro, energetic rhythm game music, bright detuned saw lead with a catchy hook, sidechain pumping chords, punchy four-on-the-floor kick, chiptune 8-bit arpeggios, build-up with snare roll then big drop, uplifting and hype, 2010s Newgrounds electronic'),
    ('dubstep', 140, ['F minor', 'D minor', 'A minor', 'E minor'], 'melodic dubstep, energetic and catchy, bright supersaw lead melody, growling wobble bass in the drop, half-time heavy drums, 8-bit chiptune arpeggios in the intro, euphoric build-up, rhythm game soundtrack, 2010s Newgrounds electronic'),
    ('drumstep', 175, ['E minor', 'C minor', 'G minor', 'B minor'], 'drumstep, fast drum and bass energy with dubstep bass, aggressive and exciting, catchy square and saw lead, rapid snare rolls, chiptune bleeps, big drop, rhythm game music, 2010s Newgrounds electronic'),
    ('chipdans', 140, ['C major', 'A minor', 'D major', 'E minor'], 'chiptune electro dance, happy and energetic, 8-bit square wave lead melody with bounce, glitchy arpeggios, punchy electronic drums, sidechain synth chords, catchy video game hook, rhythm game music, 2010s Newgrounds electronic'),
]
if '--sats' in sys.argv and arg('--sats', '') == 'gd':
    FORSLAG = []
    for si, (namn, bpm, keys, tags) in enumerate(GD_STILAR):
        for k, key in enumerate(keys):
            FORSLAG.append((100 + si * 4 + k + 1, f'gd-{namn}-{k + 1}', bpm + (0, 4, -2, 6)[k], key, tags))

# Omgång 3 (Carl: «behöver inte vara chiptune eller 8-bit … låt AI bestämma»): öppen beskrivning,
# modellen väljer genre och ljud. Bara tempo och tonart varierar.
FRI = 'energetic catchy instrumental music for a fast arcade racing and rhythm game, memorable lead melody, driving beat, exciting build-ups and big drops, high energy, fun'
FRI_VAR = [(128, 'A minor'), (140, 'F minor'), (150, 'C major'), (160, 'E minor'), (174, 'G minor'), (132, 'D major'), (145, 'B minor'), (170, 'F# minor'),
           (136, 'C minor'), (155, 'A major'), (128, 'E major'), (165, 'D minor'), (142, 'G major'), (175, 'A minor'), (150, 'Bb major'), (138, 'C# minor')]
if '--sats' in sys.argv and arg('--sats', '') == 'fri':
    FORSLAG = [(200 + i + 1, f'fri-{i + 1:02d}', bpm, key, FRI) for i, (bpm, key) in enumerate(FRI_VAR)]

# Omgång 4 (Carl: «eurodance, trance med mycket melodi … episka … går upp och ner i fart … bygger upp»):
# sexton stilar × varianter, längre låtar och en låtstruktur med uppbyggnad, break och drop i lyrics-fältet.
EURO_STILAR = [
    ('eurodance', 140, ['A minor', 'C minor', 'F# minor', 'D minor'], '90s eurodance, euphoric and epic, huge catchy synth lead melody, bouncy offbeat octave bass, four-on-the-floor kick, stabbing piano chords, rising energy, instrumental anthem'),
    ('uplifting', 138, ['F minor', 'A minor', 'E minor', 'G minor'], 'uplifting trance, epic and emotional, soaring supersaw lead melody, rolling offbeat bass, long euphoric build-up with snare roll and riser, massive breakdown with strings and piano, then explosive drop'),
    ('handsup', 142, ['B minor', 'D minor', 'G minor', 'C# minor'], 'hands up dance, euphoric and fast, very catchy bright lead hook, pumping bass, big supersaw chords, energetic build-up and drop, happy epic melody'),
    ('episk', 136, ['D minor', 'C minor', 'E minor', 'F# minor'], 'epic orchestral trance, cinematic and heroic, huge supersaw lead with choir pads and orchestral strings, dramatic breakdown, slowly rising build-up that speeds up, triumphant drop'),
    ('eurotrance', 145, ['A minor', 'E minor', 'B minor', 'G minor'], 'eurotrance, energetic and melodic, catchy arpeggiated synth lead, driving kick and offbeat bass, gated trance pads, tension build-up, euphoric climax'),
    ('psy', 145, ['F# minor', 'D minor', 'A minor', 'E minor'], 'melodic psytrance, fast rolling bassline, hypnotic arpeggios, epic soaring lead melody, filter sweep build-ups, intense drop, racing energy'),
]
EURO_STRUKTUR = '[Intro]\n\n[Build-up]\n\n[Drop]\n\n[Breakdown - half-time, slow and epic]\n\n[Build-up - speeding up]\n\n[Drop - full energy]\n\n[Outro]'
TEMPOFART = 'dynamic tempo feel, slows down in the breakdown then accelerates into the drop, multiple build-ups and drops'
LYRICS = '[Instrumental]'
if '--sats' in sys.argv and arg('--sats', '') == 'euro':
    FORSLAG = []
    LYRICS = EURO_STRUKTUR
    for si, (namn, bpm, keys, tags) in enumerate(EURO_STILAR):
        for k, key in enumerate(keys):
            FORSLAG.append((300 + si * 4 + k + 1, f'euro-{namn}-{k + 1}', bpm + (0, 3, -2, 5)[k], key, tags + ', ' + TEMPOFART))

# Omgång 5 (Carl: E3 och E24 ska vara med; «mer arkadmusik … arkadmaskinernas sound … kan du mata den själv
# med musik?»). Förebilder är bara våra egna låtar (E3, E24 och spelets egen synthlåt race.wav), aldrig
# andras – då kan resultatet bli en kopia. Filerna ligger i ComfyUI:s input-mapp som kk-ref-*.
# ref = (fil, 'klang' | 'klang-utan-koder' | 'a2a', denoise)
ARKAD = {
    'fm': '1990s arcade cabinet music, FM synthesis sound chip, punchy slap FM bass, bright FM brass and bell lead melody, crisp sampled drums, fast catchy coin-op racing game theme, high energy',
    'fmeuro': 'late 1990s arcade racing music, FM synth eurobeat, fast octave bass, heroic FM lead melody, synth stabs, driving four-on-the-floor, coin-op cabinet sound, euphoric',
    'fm80': '1980s arcade machine music, sound chip with square wave lead and FM bass, fast bouncy melody, simple punchy drums, coin-op racing, catchy and bright',
    'fmtrance': 'arcade cabinet trance, FM synth lead with lots of melody, trance arpeggios, offbeat bass, build-up and drop, coin-op rhythm game energy',
}
if '--sats' in sys.argv and arg('--sats', '') == 'arkad':
    FORSLAG, nr, LYRICS = [], 400, EURO_STRUKTUR
    def lagg(namn, bpm, key, stil, ref=None):
        global nr; nr += 1; FORSLAG.append((nr, f'arkad-{namn}', bpm, key, ARKAD[stil], ref))
    for stil, (b, k1, k2) in {'fm': (150, 'A minor', 'D minor'), 'fmeuro': (155, 'F# minor', 'C minor'), 'fm80': (160, 'C major', 'E minor'), 'fmtrance': (142, 'G minor', 'B minor')}.items():
        lagg(f'{stil}-1', b, k1, stil); lagg(f'{stil}-2', b + 4, k2, stil)                         # 401–408 bara text
    for i, stil in enumerate(['fm', 'fmeuro', 'fm80', 'fmtrance']):                               # 409–412 klang från spelets synthlåt
        lagg(f'synthklang-{stil}', 150 + i * 3, ['E minor', 'A minor', 'D minor', 'G minor'][i], stil, ('kk-ref-race90.wav', 'klang' if i % 2 == 0 else 'klang-utan-koder', 1.0))
    for i, stil in enumerate(['fmeuro', 'fm', 'fmtrance', 'fm80']):                               # 413–416 klang från E3
        lagg(f'e3klang-{stil}', 140 + i * 2, ['C minor', 'A minor', 'F minor', 'D minor'][i], stil, ('kk-ref-e3.mp3', 'klang' if i % 2 == 0 else 'klang-utan-koder', 1.0))
    for i, stil in enumerate(['fmtrance', 'fm', 'fmeuro', 'fm80']):                               # 417–420 klang från E24
        lagg(f'e24klang-{stil}', 145 + i * 2, ['E minor', 'F# minor', 'B minor', 'A minor'][i], stil, ('kk-ref-e24.mp3', 'klang' if i % 2 == 0 else 'klang-utan-koder', 1.0))
    lagg('e3-om-fmeuro', 140, 'C minor', 'fmeuro', ('kk-ref-e3.mp3', 'a2a', 0.6))                  # 421–424 gör om E3/E24 i arkadsound
    lagg('e3-om-fm', 140, 'C minor', 'fm', ('kk-ref-e3.mp3', 'a2a', 0.75))
    lagg('e24-om-fmtrance', 150, 'E minor', 'fmtrance', ('kk-ref-e24.mp3', 'a2a', 0.6))
    lagg('e24-om-fm', 150, 'E minor', 'fm', ('kk-ref-e24.mp3', 'a2a', 0.75))

# Omgång 6 (Carl: «kan vi hämta en annan modell … musiken blir inte så bra»): ACE Music V1 Flash (släppt 2026-12-10,
# bästa öppna modellen på WildSongBench; egen licens: kommersiellt ok under 500 000 USD i årsomsättning, inga anspråk
# på det som skapas, ingen märkning krävs när spelet bara innehåller låtarna). Kör med --modell flash.
# Stilarna utgår från Carls val: E3 eurodance, E24 melodisk psytrance, A7 arkadtrance, A24 FM-arkad.
FLASH_STILAR = [
    ('eurodance', 140, ['F# minor', 'A minor', 'C minor'], 'Epic 90s eurodance instrumental. Huge catchy synth lead melody that sticks in your head, bouncy offbeat octave bass, four-on-the-floor kick, stabbing piano chords, euphoric and energetic'),
    ('psytrance', 148, ['E minor', 'F# minor', 'D minor'], 'Melodic psytrance instrumental. Fast rolling sixteenth-note bassline, hypnotic arpeggios, soaring epic lead melody, filter-sweep build-ups, intense drops, racing energy'),
    ('arkadtrance', 142, ['G minor', 'B minor', 'E minor'], 'Arcade cabinet trance instrumental. Bright FM synth lead with lots of melody, sparkling trance arpeggios, offbeat bass, coin-op racing game energy, build-up and euphoric drop'),
    ('fmarkad', 150, ['E minor', 'A minor', 'C minor'], '1990s arcade racing game music instrumental. FM synthesis sound chip, punchy slap FM bass, bright FM brass and bell lead melody, crisp sampled drums, fast and catchy coin-op cabinet sound'),
    ('eurobeat', 156, ['F# minor', 'D minor', 'B minor'], 'Fast arcade eurobeat instrumental. Driving octave bass, heroic synth lead melody, brass stabs, energetic four-on-the-floor, high speed racing, euphoric chorus melody'),
    ('handsup', 145, ['B minor', 'G minor', 'C# minor'], 'Hands up dance instrumental. Euphoric and fast, very catchy bright lead hook, pumping bass, huge supersaw chords, emotional melody, energetic build-up and drop'),
    ('episk', 138, ['D minor', 'C minor', 'F minor'], 'Epic orchestral trance instrumental. Cinematic and heroic, soaring supersaw lead, choir pads and strings, dramatic slow breakdown, rising build-up that speeds up, triumphant drop'),
    ('chipdans', 150, ['A minor', 'E minor', 'C major'], 'Arcade chiptune dance instrumental. Bright square wave lead melody mixed with modern synths, punchy electronic drums, sidechained chords, catchy video game hook, high energy'),
]
FLASH_STRUKTUR = '[Intro]\n[Instrumental]\n\n[Build-up]\n[Instrumental]\n\n[Drop]\n[Instrumental]\n\n[Breakdown]\n[Instrumental]\n\n[Build-up]\n[Instrumental]\n\n[Drop]\n[Instrumental]\n\n[Outro]\n[Instrumental]'
# Omgång 7 (Carl: «mycket bättre … be modellen göra mega man-liknande låtar och castlevania, ta lite insp»).
# Bara stildrag i ord – inga spelnamn, inga kända melodier – så att inget blir en kopia.
RETRO_STILAR = [
    ('hjalte-chip', 160, ['E minor', 'A minor', 'D minor'], 'Heroic 8-bit NES action stage music instrumental. Fast determined minor-key hero melody on bright pulse waves, rapid arpeggios, driving triangle bass in eighth notes, punchy noise drums with syncopated rock fills, robot platformer adventure, catchy and memorable'),
    ('hjalte-rock', 165, ['B minor', 'F# minor', 'C minor'], 'Chiptune rock instrumental. Heroic 8-bit square wave lead melody doubled by distorted rock guitar, fast rock drums, galloping bass, robot hero action stage energy, catchy melodic hook, key change for the final chorus'),
    ('hjalte-trance', 145, ['A minor', 'G minor', 'E minor'], 'Heroic chiptune melody over euphoric trance. 8-bit pulse wave hero lead, fast arpeggios, offbeat trance bass, supersaw chords, build-up and big drop, robot action game energy, lots of melody'),
    ('gotisk-chip', 150, ['D minor', 'C minor', 'G minor'], 'Gothic 8-bit NES castle stage music instrumental. Dramatic harmonic minor melody, baroque counterpoint on pulse waves like a harpsichord, galloping triangle bass, fast noise drums, vampire castle adventure, haunting and heroic'),
    ('gotisk-rock', 155, ['D minor', 'E minor', 'A minor'], 'Gothic neoclassical rock instrumental. Baroque harmonic minor melody on violin and harpsichord with church organ, fast metal drums, galloping bass, dramatic Bach-like counterpoint, haunted castle night, epic and heroic'),
    ('gotisk-trance', 142, ['C minor', 'F minor', 'D minor'], 'Gothic eurodance trance instrumental. Dramatic harmonic minor lead melody on harpsichord and synth, pipe organ chords, choir pads, driving four-on-the-floor kick, offbeat bass, build-up and epic drop, dark castle energy'),
    ('robotboss', 175, ['F# minor', 'E minor', 'B minor'], 'Intense 8-bit boss battle music instrumental. Urgent fast minor melody, aggressive arpeggiated pulse waves, pounding bass, rapid drum fills, mechanical robot fortress, short looping tension that keeps building'),
    ('slottsfinal', 160, ['D minor', 'G minor', 'C minor'], 'Epic gothic final battle music instrumental. Dramatic organ and harpsichord, soaring violin lead melody, chiptune arpeggios layered with orchestra and rock drums, harmonic minor, heroic and dark, slow ominous intro that accelerates into full speed'),
]
# Omgång 8 (Carl: «testa också att göra geometry dash»; N8 arkadtrance «riktigt bra»). Spelnamnet med som
# inspiration, egen melodi. Nr 801–824.
GD2_STILAR = [
    ('electro', 128, ['A minor', 'C minor', 'F minor'], 'Energetic electro house for a rhythm platformer. Bright detuned saw lead with a very catchy hook, sidechain pumping chords, punchy four-on-the-floor kick, glitchy chiptune arpeggios, snare roll build-up into a big drop'),
    ('complextro', 130, ['G minor', 'D minor', 'E minor'], 'Complextro instrumental. Rapidly switching synth leads and bass stabs, glitchy cuts, bright melodic hook, punchy electro drums, chiptune bleeps, energetic build-ups and drops'),
    ('dubstep', 140, ['F minor', 'A minor', 'C# minor'], 'Melodic dubstep instrumental. Euphoric supersaw lead melody, emotional chords, growling wobble bass in the drop, half-time heavy drums, 8-bit arpeggios in the intro, huge build-up'),
    ('drumstep', 174, ['E minor', 'B minor', 'G minor'], 'Drumstep instrumental. Fast drum and bass energy with dubstep bass, aggressive catchy lead, rapid snare rolls, chiptune bleeps, intense drop, adrenaline'),
    ('chipelektro', 145, ['C major', 'A minor', 'D major'], 'Happy chiptune electro dance instrumental. Bouncy 8-bit square lead melody, glitchy arpeggios, sidechained synth chords, punchy electronic drums, joyful catchy video game hook'),
    ('trance', 140, ['G minor', 'E minor', 'B minor'], 'Euphoric melodic trance-electro instrumental for a rhythm platformer. Bright arcade FM and supersaw lead with lots of melody, sparkling arpeggios, offbeat bass, big build-up and euphoric drop'),
    ('hardstyle', 150, ['A minor', 'F# minor', 'D minor'], 'Euphoric hardstyle instrumental. Distorted hard kick, epic supersaw lead melody, emotional breakdown, reverse bass, massive climax, rhythm game intensity'),
    ('hardcore', 170, ['E minor', 'C minor', 'A minor'], 'Happy hardcore instrumental. Very fast euphoric piano and synth lead melody, pounding kick, bright arpeggios, uplifting and intense, rhythm game energy'),
]
if '--sats' in sys.argv and arg('--sats', '') == 'gd2':
    FORSLAG, LYRICS = [], FLASH_STRUKTUR
    for si, (namn, bpm, keys, tags) in enumerate(GD2_STILAR):
        tags = 'Inspired by the style of the Geometry Dash soundtrack, but an original new composition with its own melody, not a cover. ' + tags
        for k, key in enumerate(keys):
            FORSLAG.append((800 + si * 3 + k + 1, f'gd2-{namn}-{k + 1}', bpm + (0, 4, -3)[k], key, tags))
MODELL = arg('--modell', 'step')
# Omgång 9: N8 och N9 (arkadtrance) var Carls favoriter → fler i samma stil, nr 901–912.
if '--sats' in sys.argv and arg('--sats', '') == 'arkadtrance':
    FORSLAG, LYRICS = [], FLASH_STRUKTUR
    tags = next(t for n, b, k, t in FLASH_STILAR if n == 'arkadtrance')
    for i, (bpm, key) in enumerate([(146, 'B minor'), (139, 'E minor'), (144, 'A minor'), (148, 'F# minor'), (142, 'D minor'), (150, 'C# minor'),
                                    (140, 'G minor'), (145, 'C minor'), (147, 'E minor'), (143, 'B minor'), (138, 'F minor'), (152, 'A minor')]):
        FORSLAG.append((901 + i, f'arkadtrance-{i + 1:02d}', bpm, key, tags))
# Carl samma kväll: «använd de riktiga titlarna även till AI-modellen så den fattar». --sats retronamn ger samma
# stilar med spelet nämnt som inspiration, men med krav på egen melodi (ingen cover). Nr 701–724.
RETRO_SPEL = {'hjalte-chip': 'Mega Man', 'hjalte-rock': 'Mega Man', 'hjalte-trance': 'Mega Man', 'robotboss': 'Mega Man',
              'gotisk-chip': 'Castlevania', 'gotisk-rock': 'Castlevania', 'gotisk-trance': 'Castlevania', 'slottsfinal': 'Castlevania'}
if '--sats' in sys.argv and arg('--sats', '') in ('retro', 'retronamn'):
    FORSLAG, LYRICS, med = [], FLASH_STRUKTUR, arg('--sats', '') == 'retronamn'
    for si, (namn, bpm, keys, tags) in enumerate(RETRO_STILAR):
        if med: tags = f'Inspired by the style of the classic NES {RETRO_SPEL[namn]} soundtracks, but an original new composition with its own melody, not a cover. ' + tags
        for k, key in enumerate(keys):
            FORSLAG.append(((700 if med else 600) + si * 3 + k + 1, f'retro{"namn" if med else ""}-{namn}-{k + 1}', bpm + (0, 4, -3)[k], key, tags))
if '--sats' in sys.argv and arg('--sats', '') == 'flash':
    FORSLAG, LYRICS = [], FLASH_STRUKTUR
    for si, (namn, bpm, keys, tags) in enumerate(FLASH_STILAR):
        for k, key in enumerate(keys):
            FORSLAG.append((500 + si * 3 + k + 1, f'flash-{namn}-{k + 1}', bpm + (0, 4, -3)[k], key, tags))

def wf_flash(seed, tags, bpm, key):
    caption = f'{tags}. {bpm} BPM, {key}. Video game soundtrack, no vocals. Builds up, breaks down slow and epic, then speeds back up into a big drop.'
    return {
        '1': {'class_type': 'CheckpointLoaderSimple', 'inputs': {'ckpt_name': 'ace_music_v1_flash_int8_convrot.safetensors'}},
        '4': {'class_type': 'TextEncodeAceMusicFlash', 'inputs': {'clip': ['1', 1], 'caption': caption, 'lyrics': LYRICS, 'duration': SEK, 'seed': seed, 'use_abc': True}},
        '5': {'class_type': 'ConditioningZeroOut', 'inputs': {'conditioning': ['4', 0]}},
        '6': {'class_type': 'EmptyAceMusicFlashLatentAudio', 'inputs': {'seconds': ['4', 1], 'batch_size': 1}},
        '8': {'class_type': 'KSampler', 'inputs': {'model': ['1', 0], 'positive': ['4', 0], 'negative': ['5', 0], 'latent_image': ['6', 0], 'seed': seed, 'steps': 15, 'cfg': 1.0,
              'sampler_name': 'ab3', 'scheduler': 'simple', 'denoise': 1.0}},
        '9': {'class_type': 'VAEDecodeAudio', 'inputs': {'samples': ['8', 0], 'vae': ['1', 2]}},
        '10': {'class_type': 'SaveAudioMP3', 'inputs': {'audio': ['9', 0], 'filename_prefix': 'kurvkungen/flash', 'quality': 'V0'}},
    }

def wf(seed, tags, bpm, key, ref=None):
    if MODELL == 'flash': return wf_flash(seed, tags, bpm, key)
    g = wf_bas(seed, tags, bpm, key)
    if not ref: return g
    fil, laege, denoise = ref
    g['20'] = {'class_type': 'LoadAudio', 'inputs': {'audio': fil}}
    g['21'] = {'class_type': 'VAEEncodeAudio', 'inputs': {'audio': ['20', 0], 'vae': ['3', 0]}}
    if laege == 'a2a':
        g['8']['inputs']['latent_image'] = ['21', 0]; g['8']['inputs']['denoise'] = denoise
    else:
        g['22'] = {'class_type': 'ReferenceTimbreAudio', 'inputs': {'conditioning': ['4', 0], 'latent': ['21', 0]}}
        g['8']['inputs']['positive'] = ['22', 0]
        if laege == 'klang-utan-koder': g['4']['inputs']['generate_audio_codes'] = False
    return g

def wf_bas(seed, tags, bpm, key):
    return {
        '1': {'class_type': 'UNETLoader', 'inputs': {'unet_name': 'acestep_v1.5_turbo.safetensors', 'weight_dtype': 'default'}},
        '2': {'class_type': 'DualCLIPLoader', 'inputs': {'clip_name1': 'qwen_0.6b_ace15.safetensors', 'clip_name2': 'qwen_4b_ace15.safetensors', 'type': 'ace', 'device': 'default'}},
        '3': {'class_type': 'VAELoader', 'inputs': {'vae_name': 'ace_1.5_vae.safetensors'}},
        '4': {'class_type': 'TextEncodeAceStepAudio1.5', 'inputs': {'clip': ['2', 0], 'tags': tags + ', ' + INSTR, 'lyrics': LYRICS, 'seed': seed, 'bpm': bpm, 'duration': SEK,
              'timesignature': '4', 'language': 'en', 'keyscale': key, 'generate_audio_codes': True, 'cfg_scale': 2.0, 'temperature': 0.85, 'top_p': 0.9, 'top_k': 0, 'min_p': 0.0}},
        '5': {'class_type': 'ConditioningZeroOut', 'inputs': {'conditioning': ['4', 0]}},
        '6': {'class_type': 'EmptyAceStep1.5LatentAudio', 'inputs': {'seconds': SEK, 'batch_size': 1}},
        '7': {'class_type': 'ModelSamplingAuraFlow', 'inputs': {'model': ['1', 0], 'shift': 3.0}},
        '8': {'class_type': 'KSampler', 'inputs': {'model': ['7', 0], 'positive': ['4', 0], 'negative': ['5', 0], 'latent_image': ['6', 0], 'seed': seed, 'steps': 8, 'cfg': 1.0,
              'sampler_name': 'euler', 'scheduler': 'simple', 'denoise': 1.0}},
        '9': {'class_type': 'VAEDecodeAudio', 'inputs': {'samples': ['8', 0], 'vae': ['3', 0]}},
        '10': {'class_type': 'SaveAudioMP3', 'inputs': {'audio': ['9', 0], 'filename_prefix': 'kurvkungen/forslag', 'quality': 'V0'}},
    }

def post(path, body):
    r = urllib.request.Request(HOST + path, data=json.dumps(body).encode(), headers={'Content-Type': 'application/json'})
    try: return json.load(urllib.request.urlopen(r))
    except urllib.error.HTTPError as e: sys.exit(f'ComfyUI sa nej: {e.read().decode()[:1500]}')

def get(path): return json.load(urllib.request.urlopen(HOST + path))

# Omgång 10: N23 (arkad-chipdans) «fet!!!!» → åtta till i samma stil, nr 1001–1008.
if '--sats' in sys.argv and arg('--sats', '') == 'chipdans':
    FORSLAG, LYRICS = [], FLASH_STRUKTUR
    tags = next(t for n, b, k, t in FLASH_STILAR if n == 'chipdans')
    for i, (bpm, key) in enumerate([(154, 'E minor'), (150, 'A minor'), (156, 'C minor'), (152, 'G minor'), (158, 'D minor'), (148, 'B minor'), (155, 'F# minor'), (153, 'E minor')]):
        FORSLAG.append((1001 + i, f'chipdans-{i + 1:02d}', bpm, key, tags))
# Omgång 11 (Carl: «n20, n19 spara dem, sen gör likadana fast längre versioner och massa episk trance i samma stil»).
# 1101–1102: N19/N20 med samma frö och text men 180 s. 1111–1126: episk trance, 150 s, längre låtstruktur.
FLASH_STRUKTUR_LANG = '[Intro]\n[Instrumental]\n\n[Build-up]\n[Instrumental]\n\n[Drop]\n[Instrumental]\n\n[Breakdown]\n[Instrumental]\n\n[Build-up]\n[Instrumental]\n\n[Drop]\n[Instrumental]\n\n[Bridge]\n[Instrumental]\n\n[Breakdown - slow and epic]\n[Instrumental]\n\n[Build-up - speeding up]\n[Instrumental]\n\n[Final drop - full energy]\n[Instrumental]\n\n[Outro]\n[Instrumental]'
FROFAST, LANGD, LYR, SEK0 = {}, {}, {}, SEK
if '--sats' in sys.argv and arg('--sats', '') == 'episk':
    FORSLAG, LYRICS = [], FLASH_STRUKTUR_LANG
    tags = next(t for n, b, k, t in FLASH_STILAR if n == 'episk')
    FORSLAG += [(1101, 'episk-n19-lang', 138, 'D minor', tags), (1102, 'episk-n20-lang', 142, 'C minor', tags)]
    FROFAST = {1101: 1000 + 519 * 7, 1102: 1000 + 520 * 7}
    LANGD = {1101: 180, 1102: 180}
    LYR = {1101: FLASH_STRUKTUR, 1102: FLASH_STRUKTUR}  # samma text som originalen, bara längden ändras
    for i, (bpm, key) in enumerate([(138, 'D minor'), (142, 'C minor'), (140, 'E minor'), (136, 'F minor'), (144, 'A minor'), (139, 'G minor'), (141, 'B minor'), (137, 'C# minor'),
                                    (143, 'D minor'), (138, 'F# minor'), (140, 'C minor'), (145, 'E minor'), (136, 'G minor'), (142, 'A minor'), (139, 'Bb minor'), (141, 'D minor')]):
        FORSLAG.append((1111 + i, f'episk-{i + 1:02d}', bpm, key, tags))
# Omgång 12 (Carl: «fortsätt med mega man dr wilys castle stage 2, och mega man 2 intro»). Låttitlarna skickas INTE
# till modellen – de är så kända att den kan återskapa melodierna. Spelnamnet + vad som gör låtarna bra, i ord.
# 1201–1212: slutborgsbana, 120 s. 1221–1232: intro som bygger från stilla till full fart, 120 s.
WILY = ('Inspired by the style of the classic NES Mega Man 2 soundtrack, but an original new composition with its own melody, not a cover. '
        'Final fortress stage music instrumental: a driving, determined hero melody that keeps climbing higher, bright pulse wave lead with vibrato, '
        'fast pumping eighth-note bass, punchy rock drums with snare fills, dramatic minor key with a lift to a brighter key in the chorus, '
        'the feeling of storming the villain castle for the final battle, catchy and unforgettable, chiptune with a modern punchy mix')
INTRO = ('Inspired by the style of the classic NES Mega Man 2 soundtrack, but an original new composition with its own melody, not a cover. '
         'Title screen intro instrumental: starts calm and quiet with a lonely sparse pulse wave melody and soft echo, like looking at a city skyline at night, '
         'slowly adds layers and rising arpeggios, tension builds and accelerates, then bursts into a fast, triumphant, heroic main theme with driving bass and drums, '
         'chiptune with a modern punchy mix, emotional and epic')
WILY_STRUKTUR = '[Intro]\n[Instrumental]\n\n[Verse]\n[Instrumental]\n\n[Chorus]\n[Instrumental]\n\n[Bridge]\n[Instrumental]\n\n[Verse]\n[Instrumental]\n\n[Chorus - key change]\n[Instrumental]\n\n[Outro]\n[Instrumental]'
INTRO_STRUKTUR = '[Intro - calm, sparse, slow]\n[Instrumental]\n\n[Build-up - layers added, accelerating]\n[Instrumental]\n\n[Main theme - fast and heroic]\n[Instrumental]\n\n[Breakdown]\n[Instrumental]\n\n[Build-up]\n[Instrumental]\n\n[Main theme - full energy]\n[Instrumental]\n\n[Outro]\n[Instrumental]'
if '--sats' in sys.argv and arg('--sats', '') == 'wily':
    FORSLAG, LYRICS = [], WILY_STRUKTUR
    for i, (bpm, key) in enumerate([(150, 'B minor'), (155, 'E minor'), (148, 'F# minor'), (160, 'A minor'), (152, 'D minor'), (158, 'C# minor'),
                                    (150, 'G minor'), (162, 'E minor'), (146, 'B minor'), (156, 'C minor'), (154, 'F minor'), (165, 'A minor')]):
        FORSLAG.append((1201 + i, f'wily-{i + 1:02d}', bpm, key, WILY))
    for i, (bpm, key) in enumerate([(150, 'C minor'), (155, 'G minor'), (148, 'D minor'), (160, 'E minor'), (152, 'A minor'), (158, 'B minor'),
                                    (145, 'F minor'), (162, 'F# minor'), (150, 'Eb major'), (156, 'D major'), (154, 'C# minor'), (165, 'G minor')]):
        FORSLAG.append((1221 + i, f'intro-{i + 1:02d}', bpm, key, INTRO)); LYR[1221 + i] = INTRO_STRUKTUR
# Omgång 13 (Carl: «ghostbusters och teenage mutant ninja turtles inspiration också … även turrican 2»).
# TMNT och Turrican 2 med spelnamnet. Ghostbusters utan namn: namnet ÄR ledmotivets titel, en känd poplåt som
# modellen kan återskapa – bara stilen i ord. 1301–1308 spöksynthfunk, 1311–1318 TMNT, 1321–1328 Turrican 2, 120 s.
EGEN = 'an original new composition with its own melody, not a cover. '
GAMLA_SPEL = [
    ('spokfunk', 1301, 'Spooky but fun 1980s supernatural comedy movie style synth-funk instrumental, ' + EGEN +
     'groovy slap bass, punchy synth brass stabs, eerie organ and theremin-like lead, catchy hook, upbeat drum machine with claps, playful and mysterious, adventure energy',
     [(118, 'A minor'), (122, 'E minor'), (125, 'G minor'), (120, 'D minor'), (128, 'C minor'), (124, 'B minor'), (130, 'F minor'), (126, 'A minor')]),
    ('tmnt', 1311, 'Inspired by the style of the classic Teenage Mutant Ninja Turtles arcade and NES game soundtracks, ' + EGEN +
     'Funky action beat-em-up stage music instrumental: bouncy funky bassline, bright brassy synth lead melody, rock drums, city streets and sewers at night, cool, heroic and fun, catchy and energetic',
     [(150, 'E minor'), (155, 'A minor'), (145, 'D minor'), (160, 'G minor'), (152, 'B minor'), (148, 'C minor'), (158, 'F# minor'), (156, 'E minor')]),
    ('turrican', 1321, 'Inspired by the style of the classic Amiga Turrican 2 soundtrack, ' + EGEN +
     'Epic heroic sci-fi action game music instrumental: Amiga tracker sound, soaring emotional synth lead melody, powerful orchestra hits and synth brass, layered fast arpeggios, punchy sampled drums, melancholic and triumphant, big build-ups',
     [(140, 'D minor'), (145, 'E minor'), (135, 'A minor'), (150, 'C minor'), (142, 'G minor'), (138, 'B minor'), (148, 'F minor'), (144, 'D minor')]),
]
# Omgång 14 (Carl: «ta med he-man introt … gör det i flera versioner»). Som med Ghostbusters: namnet = ledmotivet,
# så bara stilen i ord. Samma grund i fem arrangemang, nr 1401–1415, 90 s.
HJALTE_GRUND = ('Heroic 1980s fantasy cartoon title intro instrumental, ' + EGEN +
                'Bold triumphant brass fanfare opening, a hero raising a magic sword to the sky, thunder and power, marching drums, '
                'soaring heroic main melody, epic and uplifting, ')
HJALTE_VAR = [
    ('orkester', 'big orchestral and synth hybrid, French horns, timpani, strings and 80s synth pads'),
    ('synthwave', 'retro 80s synthwave arrangement, gated reverb drums, analog brass synths, arpeggiated bass, neon power'),
    ('chip', '8-bit NES chiptune arrangement, bright pulse wave fanfare, triangle bass, noise drums, arcade energy'),
    ('trance', 'euphoric eurodance trance arrangement, supersaw fanfare lead, four-on-the-floor kick, offbeat bass, build-up and drop'),
    ('rock', '80s heavy metal rock arrangement, twin lead guitars playing the fanfare, pounding drums, power chords, epic'),
]
if '--sats' in sys.argv and arg('--sats', '') == 'hjalte':
    FORSLAG, LYRICS = [], FLASH_STRUKTUR
    for vi, (namn, arr) in enumerate(HJALTE_VAR):
        for k, (bpm, key) in enumerate([(132, 'C major'), (140, 'D minor'), (128, 'Bb major')]):
            FORSLAG.append((1401 + vi * 3 + k, f'hjalte-{namn}-{k + 1}', bpm + vi * 2, key, HJALTE_GRUND + arr))
# Omgång 14b (Carl: «det är inte likt heman, prompta den bättre … säg heman så får vi se vad den gör»). Namnet med
# som stilinspiration, som med Mega Man/Doom, plus krav på egen melodi. Tätare stilbeskrivning. Nr 1421–1435, 90 s.
HEMAN_GRUND = ('Inspired by the style of the 1983 He-Man and the Masters of the Universe cartoon opening theme, ' + EGEN +
               'Early 1980s Saturday-morning TV cartoon intro instrumental: opens with a short dramatic brass fanfare over a timpani roll and a cymbal crash, '
               'then a driving heroic march in straight eighth notes with staccato strings, synth brass stabs and orchestral hits, octave-jumping bass, snare drum rolls, '
               'a bold unison hero melody on trumpets and analog synth brass, minor-key verse lifting to a triumphant major-key chorus, '
               'a power-up break with a thunder crack, held choir chord and a rising chromatic sequence, then the final fanfare and a big ending hit. ')
HEMAN_VAR = [
    ('tv', 'authentic 1983 TV sound: analog polysynth brass, small orchestra, Linn-style drum machine with real timpani, slightly lo-fi broadcast feel'),
    ('orkester', 'full cinematic orchestra with 80s synths, huge French horns and trumpets, choir, timpani, epic and powerful'),
    ('synthwave', 'retro 80s synthwave arrangement, gated reverb drums, big analog brass synths, arpeggiated bass, neon power'),
    ('chip', '8-bit NES chiptune arrangement, bright pulse wave fanfare, triangle bass, noise drums and rolls, arcade energy'),
    ('trance', 'euphoric eurodance trance arrangement, supersaw brass fanfare lead, four-on-the-floor kick, offbeat bass, build-up and drop'),
]
HEMAN_STRUKTUR = '[Intro - brass fanfare, timpani roll]\n[Instrumental]\n\n[Verse - driving heroic march]\n[Instrumental]\n\n[Chorus - triumphant hero melody]\n[Instrumental]\n\n[Break - thunder, power-up, rising]\n[Instrumental]\n\n[Chorus - full power]\n[Instrumental]\n\n[Outro - final fanfare, big ending hit]\n[Instrumental]'
if '--sats' in sys.argv and arg('--sats', '') == 'heman':
    FORSLAG, LYRICS = [], HEMAN_STRUKTUR
    for vi, (namn, arr) in enumerate(HEMAN_VAR):
        for k, (bpm, key) in enumerate([(126, 'D minor'), (132, 'C minor'), (120, 'E minor')]):
            FORSLAG.append((1421 + vi * 3 + k, f'heman-{namn}-{k + 1}', bpm + vi * 2, key, HEMAN_GRUND + arr))
# Omgång 15 (Carl: «Doom OST – E1M1, gör versioner av denna också»). Spelnamnet med, aldrig spårtiteln eller riffet.
DOOM_GRUND = ('Inspired by the style of the classic 1993 Doom soundtrack, ' + EGEN +
              'Fast aggressive thrash metal instrumental for a first-person shooter level: chugging palm-muted low E riffs with rapid galloping rhythm, '
              'chromatic power chord stabs, relentless double-time drums, dark and adrenaline-pumping, ')
DOOM_VAR = [
    ('fm', '1990s PC sound card FM synthesis MIDI metal, OPL synth guitars and bass, punchy MIDI drums'),
    ('metal', 'modern heavy metal production, real distorted guitars, tight double kick drums, huge mix'),
    ('chip', '8-bit chiptune metal arrangement, pulse wave riffs, fast triangle bass, noise drums'),
    ('synth', 'synthwave metal arrangement, distorted guitars with retro 80s synths and arpeggios, gated drums'),
    ('industri', 'industrial metal arrangement, mechanical drums, distorted synth bass, noisy textures, menacing'),
]
if '--sats' in sys.argv and arg('--sats', '') == 'doom':
    FORSLAG, LYRICS = [], FLASH_STRUKTUR
    for vi, (namn, arr) in enumerate(DOOM_VAR):
        for k, (bpm, key) in enumerate([(165, 'E minor'), (175, 'E minor'), (155, 'D minor')]):
            FORSLAG.append((1501 + vi * 3 + k, f'doom-{namn}-{k + 1}', bpm, key, DOOM_GRUND + arr))
if '--sats' in sys.argv and arg('--sats', '') == 'gamlaspel':
    FORSLAG, LYRICS = [], FLASH_STRUKTUR
    for namn, start, tags, var in GAMLA_SPEL:
        for i, (bpm, key) in enumerate(var):
            FORSLAG.append((start + i, f'{namn}-{i + 1:02d}', bpm, key, tags))
if '--sats' in sys.argv and arg('--sats', '') not in ('gd', 'fri', 'euro', 'arkad', 'flash', 'retro', 'retronamn', 'gd2', 'arkadtrance', 'chipdans', 'episk', 'wily', 'gamlaspel', 'hjalte', 'heman', 'doom'):
    sys.exit('Okänd --sats: ' + arg('--sats', ''))
# Delat grafikkort (D:\GamesProjects\ai-ljud\DELA-GRAFIKKORTET.md, Carl 2026-12-12): ta heavy.lock per låt, släpp
# ComfyUI:s modeller och låset efter varje låt och vänta några sekunder, så att Tornvakt/Last Fire m.fl. kan turas om.
LOCK = r'D:\GamesProjects\_lock\heavy.lock'

def pid_lever(pid):
    import ctypes
    h = ctypes.windll.kernel32.OpenProcess(0x1000, False, int(pid))  # PROCESS_QUERY_LIMITED_INFORMATION
    if not h: return False
    kod = ctypes.c_ulong()
    ctypes.windll.kernel32.GetExitCodeProcess(h, ctypes.byref(kod)); ctypes.windll.kernel32.CloseHandle(h)
    return kod.value == 259  # STILL_ACTIVE

def lock():
    os.makedirs(os.path.dirname(LOCK), exist_ok=True)
    w = 0
    while True:
        try:
            fd = os.open(LOCK, os.O_CREAT | os.O_EXCL | os.O_WRONLY)
            with os.fdopen(fd, 'w') as f: json.dump({'pid': os.getpid(), 'label': 'kurvkungen musik (ACE Music Flash i ComfyUI)', 't': time.time()}, f)
            return
        except FileExistsError:
            try:
                info = json.load(open(LOCK))
                if not pid_lever(info.get('pid', 0)) or time.time() - info.get('t', 0) > 3 * 3600:
                    os.remove(LOCK); continue
                if w % 120 == 0: print(f"väntar på låset ({info.get('label', '?')}) {w // 60} min", flush=True)
            except (OSError, ValueError): pass
            time.sleep(5); w += 5

def unlock():
    try:
        if json.load(open(LOCK)).get('pid') == os.getpid(): os.remove(LOCK)
    except (OSError, ValueError): pass

def frigor():
    try: post('/free', {'unload_models': True, 'free_memory': True})
    except Exception as e: print('ComfyUI /free misslyckades:', e, flush=True)

import atexit; atexit.register(unlock)
LYRICS0 = LYRICS
outdir = get('/system_stats')  # kollar att servern svarar
for nr, namn, bpm, key, tags, *ref in FORSLAG:
    if BARA and nr not in BARA: continue
    if '--hoppa' in sys.argv and os.path.exists(os.path.join(ut, f'{nr:02d}-{namn}.mp3')): continue  # redan gjord
    lock()
    t0 = time.time()
    SEK, LYRICS = LANGD.get(nr, SEK0), LYR.get(nr, LYRICS0)
    seed = FROFAST.get(nr, 1000 + nr * 7 + int(arg('--frö', 0)))
    # --forst lägger jobbet först i ComfyUI:s kö (förtur framför andra omgångar som körs samtidigt)
    pid = post('/prompt', {'prompt': wf(seed, tags, bpm, key, ref[0] if ref else None), 'front': '--forst' in sys.argv})['prompt_id']
    while True:
        h = get('/history/' + pid)
        if pid in h:
            st = h[pid].get('status', {})
            if st.get('status_str') == 'error': print(f'{nr} {namn}: FEL', json.dumps(st)[:400], flush=True); break
            outs = h[pid].get('outputs', {})
            files = [a for o in outs.values() for a in o.get('audio', [])]
            if files:
                f = files[0]
                q = urllib.parse.urlencode({'filename': f['filename'], 'subfolder': f.get('subfolder', ''), 'type': f.get('type', 'output')})
                dst = os.path.join(ut, f'{nr:02d}-{namn}.mp3')
                with urllib.request.urlopen(HOST + '/view?' + q) as r, open(dst, 'wb') as w: shutil.copyfileobj(r, w)
                print(f'{nr} {namn}: klar på {time.time() - t0:.0f} s -> {dst}', flush=True)
                break
        time.sleep(2)
    frigor(); unlock(); time.sleep(4)  # turas om på kortet med de andra spelen
