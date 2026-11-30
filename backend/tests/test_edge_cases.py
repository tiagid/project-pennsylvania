import math
import struct
import wave

import pytest
from fastapi.testclient import TestClient

from backend import main
from backend.transcribe import audio_to_notes

client = TestClient(main.app)


def write_wav(path, freqs, seconds=1.0, rate=22050):
    #each entry in freqs is one note, a list inside it means those play at the same time
    with wave.open(str(path), "w") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(rate)
        for f in freqs:
            chord = f if isinstance(f, list) else [f]
            for i in range(int(seconds * rate)):
                sample = sum(math.sin(2 * math.pi * hz * i / rate) for hz in chord) * 0.5 / len(chord)
                w.writeframes(struct.pack("<h", int(sample * 32767)))
    return path


def upload(url, path, name=None, **form):
    with open(path, "rb") as f:
        return client.post(url, files={"file": (name or path.name, f)}, data=form)


def test_melody_comes_back_in_order(tmp_path):
    wav = write_wav(tmp_path / "cde.wav", [261.63, 293.66, 329.63], seconds=0.5)
    pitches = [n.pitch for n in audio_to_notes(str(wav))]
    assert pitches == [60, 62, 64]


def test_chord_comes_back_as_separate_notes(tmp_path):
    wav = write_wav(tmp_path / "chord.wav", [[261.63, 329.63, 392.0]])
    assert {n.pitch for n in audio_to_notes(str(wav))} == {60, 64, 67}


def test_corrupt_audio_gets_400_not_a_crash(tmp_path):
    bad = tmp_path / "corrupt.wav"
    bad.write_text("this is not audio " * 100)
    r = upload("/transcribe", bad)
    assert r.status_code == 400
    assert "couldn't read that file" in r.json()["detail"]


def test_empty_file_is_rejected(tmp_path):
    empty = tmp_path / "empty.wav"
    empty.write_bytes(b"")
    assert upload("/jobs", empty).status_code == 400


def test_clip_over_3_minutes_is_rejected(tmp_path):
    #low sample rate keeps the 181 second file small
    long = write_wav(tmp_path / "long.wav", [440.0], seconds=181, rate=2000)
    r = upload("/jobs", long)
    assert r.status_code == 400
    assert r.json()["detail"] == "clips have to be 3 minutes or less"


def test_uppercase_extension_still_works(tmp_path):
    wav = write_wav(tmp_path / "a4.wav", [440.0])
    r = upload("/transcribe", wav, name="MEMO.WAV")
    assert r.status_code == 200
    assert 'filename="MEMO.mid"' in r.headers["content-disposition"]


@pytest.mark.parametrize("bpm, code", [(39, 400), (40, 200), (240, 200), (241, 400)])
def test_tempo_limits(tmp_path, bpm, code):
    wav = write_wav(tmp_path / "a4.wav", [440.0])
    assert upload("/transcribe", wav, bpm=str(bpm)).status_code == code


def test_result_is_404_until_the_job_is_done():
    main.jobs["waiting-job"] = {"state": "waiting", "seconds": 1, "estimate": 1, "name": "a.wav"}
    try:
        assert client.get("/status/waiting-job").json() == {"state": "waiting", "percent": 0, "bpm": None}
        assert client.get("/result/waiting-job").status_code == 404
    finally:
        main.jobs.pop("waiting-job")


def test_result_can_only_be_downloaded_once():
    main.jobs["done-job"] = {"state": "done", "midi": b"MThd", "name": "song.wav", "bpm": 120}
    assert client.get("/result/done-job").status_code == 200
    assert client.get("/result/done-job").status_code == 404


def test_job_that_crashes_reports_failed(tmp_path, monkeypatch):
    def boom(*args):
        raise RuntimeError("model fell over")

    monkeypatch.setattr(main, "audio_to_midi", boom)
    wav = write_wav(tmp_path / "a4.wav", [440.0])
    job_id = upload("/jobs", wav).json()["job_id"]
    #the test client runs the background job before it hands back the response
    assert client.get(f"/status/{job_id}").json()["state"] == "failed"
    assert client.get(f"/result/{job_id}").status_code == 404
