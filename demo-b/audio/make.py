"""데모B의 가상 진료 녹음을 만든다. 목소리도 컴퓨터가 만든 것이다.

준비: pip install supertonic, ffmpeg
실행: python demo-b/audio/make.py
"""
import json
import subprocess
from pathlib import Path

import numpy as np
from supertonic import TTS

HERE = Path(__file__).parent
ROOT = HERE.parent.parent
RATE = 24000
GAP_MS = 400
VOICE = {"doctor": "M1", "patient": "F2"}
READ = {"118이고": "백십팔이고", "6.2퍼센트": "육 점 이 퍼센트", "30분씩": "삼십 분씩", "3개월": "삼 개월",
        "8시간": "여덟 시간", "2주": "이 주"}

tts = TTS()


def speak(line):
    text = line["text"]
    for written, spoken in READ.items():
        text = text.replace(written, spoken)
    sound, _ = tts.synthesize(text, voice_style=tts.get_voice_style(VOICE[line["speaker"]]), lang="ko", speed=1.0)
    sound = np.asarray(sound, dtype=np.float32).reshape(-1)
    loud = np.flatnonzero(np.abs(sound) > 0.01)
    return resample(sound[max(0, loud[0] - 500) : loud[-1] + 1500], tts.sample_rate, RATE)


def ffmpeg(sound, *args):
    return subprocess.run(["ffmpeg", "-loglevel", "error", *args], input=sound, stdout=subprocess.PIPE, check=True).stdout


def resample(sound, rate, to, speed=1.0):
    raw = ffmpeg(sound.tobytes(), "-f", "f32le", "-ar", str(rate), "-ac", "1", "-i", "-",
                 "-af", f"atempo={speed}", "-ar", str(to), "-f", "f32le", "-")
    return np.frombuffer(raw, dtype=np.float32)


def save(track, name):
    # 비트레이트가 일정해야 앞부분만 잘라도 재생된다 (진료를 일찍 끝낸 경우).
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-f", "f32le", "-ar", str(RATE), "-ac", "1", "-i", "-",
                    "-b:a", "32k", "-write_xing", "0", "-id3v2_version", "0", str(HERE / name)],
                   input=track.astype(np.float32).tobytes(), check=True)


def make_live():
    """진료 중 받아쓰기 예시와 시간이 같은 녹음"""
    lines = json.loads((ROOT / "supabase/functions/summarize-visit/fixtures/01-blood-sugar.json").read_text())["segments"]
    track = np.zeros(int(RATE * (lines[-1]["end_ms"] / 1000 + 0.6)), dtype=np.float32)
    for line in lines:
        sound = speak(line)
        room = (line["end_ms"] - line["start_ms"] + GAP_MS / 2) / 1000
        speed = len(sound) / RATE / room
        print(line["seq"], f"{len(sound) / RATE:.1f}s / {room:.1f}s")
        if speed > 1:
            sound = resample(sound, RATE, RATE, min(speed * 1.01, 2))
        at = int(RATE * line["start_ms"] / 1000)
        track[at : at + len(sound)] = sound[: len(track) - at]
    save(track, "live-visit.mp3")


def make_past():
    path = HERE / "past-visit.json"
    script = json.loads(path.read_text())
    pieces, at = [], 0
    for line in script["segments"]:
        sound = speak(line)
        length = round(len(sound) / RATE * 1000)
        line["start_ms"], line["end_ms"] = at, at + length
        pieces += [sound, np.zeros(int(RATE * GAP_MS / 1000), dtype=np.float32)]
        at += round(sum(len(p) for p in pieces[-2:]) / RATE * 1000)
    save(np.concatenate(pieces), "past-visit.mp3")
    rows = ",\n".join("    " + json.dumps(line, ensure_ascii=False).replace('{"', '{ "').replace("}", " }") for line in script["segments"])
    path.write_text(f'{{\n  "segments": [\n{rows}\n  ]\n}}\n')


make_live()
make_past()
