"""Generate sound-effect takes with ElevenLabs, with a hard credit cap.

Usage: python scripts/audio/elevenlabs-generate.py <jobs.json> <out_dir> <max_credits>

jobs.json: [{"name": "kalimba_Eb5_t1", "text": "...", "duration_seconds": 1.0, "prompt_influence": 0.6}, ...]
Reads ELEVENLABS_API_KEY from .env.local (never printed). Spending is counted from the response
header `character-cost` (what ElevenLabs actually charged); before each call the cost is estimated
from the highest rate seen so far (starting at the docs' 40 credits/s), and the run stops before any
job that could pass the cap. Writes a manifest
(prompt, settings, response headers, time) next to the files as proof of paid-plan generation.
"""
import json
import pathlib
import sys
import time
import urllib.error
import urllib.request

API = "https://api.elevenlabs.io/v1/sound-generation"
MODEL = "eleven_text_to_sound_v3"
CREDITS_PER_SECOND = 40


def api_key() -> str:
    for line in pathlib.Path(".env.local").read_text(encoding="utf-8").splitlines():
        if line.startswith("ELEVENLABS_API_KEY="):
            return line.split("=", 1)[1].strip().strip('"').strip("'")
    sys.exit("ELEVENLABS_API_KEY not found in .env.local")


def call(key: str, job: dict, fmt: str):
    body = json.dumps({
        "text": job["text"],
        "duration_seconds": job["duration_seconds"],
        "prompt_influence": job["prompt_influence"],
        "loop": False,
        "model_id": MODEL,
    }).encode()
    req = urllib.request.Request(f"{API}?output_format={fmt}", data=body, method="POST",
                                 headers={"xi-api-key": key, "Content-Type": "application/json"})
    with urllib.request.urlopen(req, timeout=180) as r:
        return r.read(), dict(r.headers)


def main() -> None:
    jobs = json.loads(pathlib.Path(sys.argv[1]).read_text(encoding="utf-8"))
    out = pathlib.Path(sys.argv[2]); out.mkdir(parents=True, exist_ok=True)
    cap = float(sys.argv[3])
    key = api_key()
    manifest_path = out / "manifest.json"
    manifest = json.loads(manifest_path.read_text(encoding="utf-8")) if manifest_path.exists() else []
    spent = 0.0
    rate = CREDITS_PER_SECOND  # worst case until a real charge is seen
    fmt = "wav_48000"
    for job in jobs:
        cost = job["duration_seconds"] * rate
        if spent + cost > cap:
            print(f"STOP before {job['name']}: would reach {spent + cost:.0f} > cap {cap:.0f}")
            break
        try:
            data, headers = call(key, job, fmt)
        except urllib.error.HTTPError as e:
            detail = e.read().decode(errors="replace")[:300]
            if fmt == "wav_48000" and e.code in (400, 403, 422) and "format" in detail.lower():
                print("WAV not allowed on this plan, falling back to mp3_44100_192")
                fmt = "mp3_44100_192"
                data, headers = call(key, job, fmt)
            else:
                print(f"FAIL {job['name']}: HTTP {e.code} {detail}")
                break
        ext = "wav" if fmt.startswith("wav") else "mp3"
        path = out / f"{job['name']}.{ext}"
        path.write_bytes(data)
        charged = headers.get("character-cost") or headers.get("Character-Cost")
        if charged is not None:
            cost = float(charged)
            rate = cost / job["duration_seconds"] if rate == CREDITS_PER_SECOND else max(rate, cost / job["duration_seconds"])
        spent += cost
        keep = {k: v for k, v in headers.items() if k.lower() in ("request-id", "history-item-id", "x-request-id", "character-cost", "x-character-count", "date")}
        manifest.append({**job, "model_id": MODEL, "output_format": fmt, "file": path.name,
                         "credits": cost, "generated_at": time.strftime("%Y-%m-%dT%H:%M:%S%z"), "headers": keep})
        manifest_path.write_text(json.dumps(manifest, indent=2, ensure_ascii=False), encoding="utf-8")
        print(f"ok {path.name} ({cost:.0f} credits, total {spent:.0f}) headers={keep}")
    print(f"credits spent (from character-cost): {spent:.0f}")


if __name__ == "__main__":
    main()
