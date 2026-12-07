# Film A soundtrack: filtered rain noise + a few soft piano-like notes + a warm chord at the door.
import wave, struct, math, random
SR, DUR = 44100, 15.0
N = int(SR * DUR); L = [0.0] * N; R = [0.0] * N
random.seed(3)
lp1 = lp2 = 0.0
for i in range(N):  # rain: two-pole low-passed noise with slow swell
    w = random.uniform(-1, 1); lp1 += 0.18 * (w - lp1); lp2 += 0.18 * (lp1 - lp2)
    t = i / SR; amp = 0.22 * min(1, t / 1.0) * (1 - 0.5 * max(0, (t - 11) / 4))
    L[i] += lp2 * amp * 2.2; R[i] += (lp1 - lp2) * amp * 3.0 + lp2 * amp * 1.6
def note(t0, f, a=0.12, d=2.8, pan=0.5):
    for i in range(int(t0 * SR), min(N, int((t0 + d * 2) * SR))):
        t = i / SR - t0; e = math.exp(-t / d * 2.2) * min(1, t * 300)
        s = a * e * (math.sin(2 * math.pi * f * t) + 0.35 * math.sin(4 * math.pi * f * t) + 0.12 * math.sin(6 * math.pi * f * t))
        L[i] += s * (1 - pan); R[i] += s * pan
hz = lambda m: 440 * 2 ** ((m - 69) / 12)
for t0, m, p in [(1.2, 69, .4), (3.0, 67, .6), (4.8, 64, .45), (7.2, 62, .55), (9.6, 69, .5)]:
    note(t0, hz(m), pan=p)
for m in [53, 60, 64, 67, 72]:  # F major add-9-ish warmth at the door
    note(11.4, hz(m), a=0.08, d=3.5, pan=0.4 + (m % 5) * 0.05)
peak = max(max(abs(x) for x in L), max(abs(x) for x in R))
with wave.open('sound.wav', 'w') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
    fade = lambda i: min(1, (N - i) / (SR * 0.8))
    w.writeframes(b''.join(struct.pack('<hh', int(L[i] / peak * 0.8 * fade(i) * 32767), int(R[i] / peak * 0.8 * fade(i) * 32767)) for i in range(N)))
