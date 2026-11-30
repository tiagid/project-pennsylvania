import React, { useState, useRef, useEffect } from "react";
import { Music2, Piano, ArrowRight, LockKeyhole, Mail, CheckCircle2, Download, RotateCcw, AudioLines, FileAudio, LogOut, UploadCloud, X, Search, Trash2, UserX, ArrowLeft, Mic, Square } from "lucide-react";
import { Midi } from "@tonejs/midi";
import { SplendidGrandPiano } from "smplr";
import { login, register, transcribeAudio, logout as signOut } from "./api";
import { listUsers, userSongs, removeSong, deleteUser } from "./admin";
import { listSongs, saveSong, songUrl } from "./songs";
import Tutorial from "./Tutorial";


function PhoneShell({ children, title, subtitle }) {
  return (
    <div className="app-bg">
      <main className="phone-shell">
        <header className="brand-bar">
          <div className="brand">
            <span className="brand-mark"><Music2 size={18} strokeWidth={2.4} /></span>
            <span>Project Pennsylvania</span>
          </div>
        </header>
        {(title || subtitle) && (
          <section className="page-heading">
            {title && <h1>{title}</h1>}
            {subtitle && <p>{subtitle}</p>}
          </section>
        )}
        {children}
      </main>
    </div>
  );
}



function LoginPage({ onSubmit, loading, error }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [mode, setMode] = useState("login");

  function submit(e) {
    e.preventDefault();
    onSubmit({ email, password, mode });
  }

  return (
    <PhoneShell title="Turn audio into MIDI" subtitle="Sign in to upload a recording and get a downloadable MIDI file.">
      <section className="card auth-card">
        <div className="segmented">
          <button className={mode === "login" ? "active" : ""} onClick={() => setMode("login")} type="button">Log in</button>
          <button className={mode === "register" ? "active" : ""} onClick={() => setMode("register")} type="button">Create account</button>
        </div>

        <form onSubmit={submit} className="form-stack">
          <label>
            <span>Email</span>
            <div className="input-wrap"><Mail size={18}/><input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" /></div>
          </label>
          <label>
            <span>Password</span>
            <div className="input-wrap"><LockKeyhole size={18}/><input required minLength={6} type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" /></div>
          </label>
          {error && <p className="error">{error}</p>}
          <button className="primary" disabled={loading} type="submit">
            {loading ? "Working…" : mode === "login" ? "Log in" : "Create account"}
            {!loading && <ArrowRight size={18}/>} 
          </button>
        </form>
      </section>
    </PhoneShell>
  );
}



function UploadPage({ onUpload, onMySongs, processing, progress, error, onLogout, userEmail }) {
  const [file, setFile] = useState(null);
  const [recording, setRecording] = useState(false);
  const [recordingError, setRecordingError] = useState("");
  const picker = useRef(null);
  const recorder = useRef(null);
  const microphoneStream = useRef(null);

  function choose(selected) {
    if (!selected || recording) return;
    setFile(selected);
  }

  useEffect(() => () => {
    if (recorder.current && recorder.current.state !== "inactive") {
      recorder.current.ondataavailable = null;
      recorder.current.onstop = null;
      recorder.current.stop();
    }
    microphoneStream.current?.getTracks().forEach((track) => track.stop());
  }, []);

  async function startRecording() {
    setRecordingError("");
    if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) {
      setRecordingError("Microphone recording is not supported by this browser.");
      return;
    }

    let stream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const formats = [
        { mimeType: "audio/webm;codecs=opus", extension: "webm" },
        { mimeType: "audio/ogg;codecs=opus", extension: "ogg" },
        { mimeType: "audio/mp4", extension: "m4a" },
      ];
      const format = formats.find(({ mimeType }) => MediaRecorder.isTypeSupported(mimeType));
      const activeRecorder = new MediaRecorder(stream, format ? { mimeType: format.mimeType } : undefined);
      const chunks = [];

      microphoneStream.current = stream;
      recorder.current = activeRecorder;
      activeRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) chunks.push(event.data);
      };
      activeRecorder.onerror = () => {
        setRecordingError("The microphone recording failed. Please try again.");
        setRecording(false);
        stream.getTracks().forEach((track) => track.stop());
      };
      activeRecorder.onstop = () => {
        stream.getTracks().forEach((track) => track.stop());
        microphoneStream.current = null;
        recorder.current = null;
        setRecording(false);

        if (chunks.length === 0) {
          setRecordingError("No audio was recorded. Please try again.");
          return;
        }

        const type = activeRecorder.mimeType || chunks[0].type || "audio/webm";
        const extension = format?.extension || (type.includes("ogg") ? "ogg" : type.includes("mp4") ? "m4a" : "webm");
        setFile(new File(chunks, `recording-${Date.now()}.${extension}`, { type }));
      };
      activeRecorder.start();
      setRecording(true);
    } catch (recordingFailure) {
      stream?.getTracks().forEach((track) => track.stop());
      microphoneStream.current = null;
      recorder.current = null;
      setRecordingError(recordingFailure.name === "NotAllowedError"
        ? "Microphone access was denied. Allow microphone access and try again."
        : "Could not start microphone recording. Please try again.");
    }
  }

  function stopRecording() {
    if (recorder.current?.state === "recording") recorder.current.stop();
  }

  return (
    <PhoneShell title="Upload your audio" subtitle="Pick a melody, vocal line, or instrumental recording. We’ll convert detected notes into a MIDI file.">
      <section className="card">
        <div
          className={`dropzone ${file ? "has-file" : ""}`}
          onClick={() => { if (!recording) picker.current?.click(); }}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => { e.preventDefault(); if (!recording) choose(e.dataTransfer.files?.[0]); }}
        >
          <input ref={picker} hidden type="file" accept="audio/*,.wav,.mp3,.m4a,.aac,.ogg,.flac" disabled={recording} onChange={(e) => choose(e.target.files?.[0])} />
          {file ? (
            <>
              <span className="upload-icon"><FileAudio size={28}/></span>
              <strong>{file.name}</strong>
              <small>{(file.size / 1024 / 1024).toFixed(2)} MB</small>
            </>
          ) : (
            <>
              <span className="upload-icon"><UploadCloud size={30}/></span>
              <strong>Choose an audio file</strong>
              <small>Tap to browse or drop a file here</small>
            </>
          )}
        </div>

        {file && (
          <button type="button" className="remove-file" onClick={() => setFile(null)}><X size={16}/> Remove file</button>
        )}
        {recording ? (
          <button type="button" className="secondary recording-button" onClick={stopRecording}>
            <Square size={17} fill="currentColor"/> Stop recording
          </button>
        ) : (
          <button type="button" className="secondary" disabled={processing} onClick={startRecording}>
            <Mic size={18}/> Record from microphone
          </button>
        )}
        {recording && <p className="recording-status" role="status">Recording from microphone…</p>}
        {recordingError && <p className="error">{recordingError}</p>}
        {error && <p className="error">{error}</p>}
        <button className="primary convert-button" disabled={!file || processing} onClick={() => onUpload(file)} type="button">
          <AudioLines size={19}/>{processing ? `Finding notes… ${progress}%` : "Convert to MIDI"}
        </button>
        {processing && <div className="progress"><div style={{ width: `${progress}%` }} /></div>}

        <div className="process-strip">
          <span>1. Upload</span><span>2. Detect notes</span><span>3. Download MIDI</span>
        </div>
        <button className="secondary" onClick={onMySongs} type="button"><Music2 size={18}/> Go to My Songs</button>
      </section>

      <footer className="signed-in">
        <span>{userEmail}</span>
        <button onClick={onLogout} type="button"><LogOut size={16}/> Log out</button>
      </footer>
    </PhoneShell>
  );
}



function ResultPage({ result, sourceFile, onAgain, onTutorial, onMySongs, onSaveSong, savingSong, savedSong, saveError }) {
  return (
    <PhoneShell title="Your MIDI is ready" subtitle="The audio has been processed and your MIDI file is ready to save.">
      <section className="card result-card">
        <div className="success-icon"><CheckCircle2 size={38}/></div>
        <p className="eyebrow">Conversion complete</p>
        <h2>{result.filename}</h2>
        <p className="muted">Created from {sourceFile?.name || "your recording"}</p>

        {result.notes && (
          <div className="stat-box">
            <strong>{Array.isArray(result.notes) ? result.notes.length : result.notes}</strong>
            <span>notes detected</span>
          </div>
        )}

        <button className="primary tutorial-button" onClick={onTutorial} type="button">
          <Piano size={19}/> Synthesia piano tutorial
        </button>
        <MidiPlayback midiUrl={result.midiUrl} />
        <button className="secondary" disabled={savingSong || savedSong} onClick={onSaveSong} type="button">
          <Music2 size={18}/>{savingSong ? "Saving to My Songs…" : savedSong ? "Saved to My Songs" : "Save to My Songs"}
        </button>
        {saveError && <p className="error">{saveError}</p>}
        <button className="secondary" onClick={onMySongs} type="button"><Music2 size={18}/> Go to My Songs</button>
        <a className="primary download" href={result.midiUrl} download={result.filename}>
          <Download size={19}/> Download MIDI
        </a>
        <button className="secondary" onClick={onAgain} type="button"><RotateCcw size={17}/> Convert another file</button>
      </section>
    </PhoneShell>
  );
}

function MidiPlayback({ midiUrl }) {
  const [notes, setNotes] = useState(null);
  const [playbackStatus, setPlaybackStatus] = useState("idle");
  const [error, setError] = useState("");
  const playback = useRef(null);

  useEffect(() => {
    let cancelled = false;
    fetch(midiUrl)
      .then((response) => {
        if (!response.ok) throw new Error(`Could not load MIDI for playback (${response.status}).`);
        return response.arrayBuffer();
      })
      .then((buffer) => {
        const midi = new Midi(buffer);
        const parsedNotes = midi.tracks.flatMap((track) => track.notes).sort((a, b) => a.time - b.time);
        if (!cancelled) {
          setNotes(parsedNotes);
          if (parsedNotes.length === 0) setError("No playable notes were found in this MIDI.");
        }
      })
      .catch((loadError) => {
        if (!cancelled) setError(loadError.message || "Could not load MIDI for playback.");
      });

    return () => {
      cancelled = true;
      const session = playback.current;
      if (!session) return;
      session.cancelled = true;
      session.timers.forEach(clearTimeout);
      if (session.context && session.context.state !== "closed") {
        session.context.close().catch((closeError) => console.error("Could not close MIDI playback audio.", closeError));
      }
      playback.current = null;
    };
  }, [midiUrl]);

  function stopPlayback() {
    const session = playback.current;
    if (!session) return;
    session.cancelled = true;
    session.timers.forEach(clearTimeout);
    playback.current = null;
    setPlaybackStatus("idle");
    if (session.context && session.context.state !== "closed") {
      session.context.close().catch((closeError) => setError(closeError.message || "Could not stop MIDI playback."));
    }
  }

  async function startPlayback() {
    if (!notes?.length) return;
    setError("");
    const session = { cancelled: false, context: null, timers: [] };
    playback.current = session;
    setPlaybackStatus("loading");

    try {
      const context = new AudioContext();
      session.context = context;
      await context.resume();
      const piano = SplendidGrandPiano(context, {
        notesToLoad: { notes: [...new Set(notes.map((note) => note.midi))], velocityRange: [70, 90], fallback: "nearest" },
      });
      await piano.load;
      if (session.cancelled) return;

      setPlaybackStatus("playing");
      notes.forEach((note) => {
        const timer = window.setTimeout(() => {
          if (!session.cancelled) {
            piano.start({
              note: note.midi,
              velocity: Math.max(1, Math.round(note.velocity * 127)),
              duration: Math.max(note.duration, 0.1),
            });
          }
        }, Math.max(0, note.time * 1000));
        session.timers.push(timer);
      });

      const endTime = Math.max(...notes.map((note) => note.time + note.duration));
      session.timers.push(window.setTimeout(() => {
        if (playback.current === session) stopPlayback();
      }, endTime * 1000 + 250));
    } catch (playbackError) {
      if (!session.cancelled) {
        setError(playbackError.message || "Could not play this MIDI.");
        setPlaybackStatus("idle");
      }
      session.cancelled = true;
      session.timers.forEach(clearTimeout);
      if (playback.current === session) playback.current = null;
      if (session.context && session.context.state !== "closed") {
        session.context.close().catch((closeError) => setError(closeError.message || "Could not close MIDI playback audio."));
      }
    }
  }

  const isActive = playbackStatus !== "idle";
  const label = playbackStatus === "loading"
    ? "Loading piano samples…"
    : playbackStatus === "playing"
      ? "Stop MIDI playback"
      : notes === null
        ? "Loading MIDI playback…"
        : "Play MIDI";

  return (
    <>
      <button
        className="secondary midi-playback"
        disabled={!notes?.length}
        onClick={isActive ? stopPlayback : startPlayback}
        type="button"
      >
        {isActive ? <Square size={17} fill="currentColor"/> : <AudioLines size={19}/>}
        {label}
      </button>
      {error && <p className="error">{error}</p>}
    </>
  );
}

function SavedSong({ song }) {
  const [downloading, setDownloading] = useState(false);
  const [error, setError] = useState("");

  async function download() {
    setDownloading(true);
    setError("");
    try {
      const url = await songUrl(song.midi_path);
      const link = document.createElement("a");
      link.href = url;
      link.download = `${song.title.replace(/[\\/:*?"<>|]/g, "_")}.mid`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (downloadError) {
      setError(downloadError.message || "Could not download this MIDI.");
    } finally {
      setDownloading(false);
    }
  }

  return (
    <div className="saved-song">
      <div>
        <strong>{song.title}</strong>
        <small>{song.created_at ? new Date(song.created_at).toLocaleDateString() : "Date unavailable"}</small>
      </div>
      <button className="remove-file" disabled={downloading} onClick={download} type="button">
        <Download size={16}/>{downloading ? "Preparing…" : "Download"}
      </button>
      {error && <p className="error">{error}</p>}
    </div>
  );
}

function MySongsPage({ onBack, onLogout, userEmail }) {
  const [songs, setSongs] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    listSongs()
      .then((savedSongs) => { if (active) setSongs(savedSongs); })
      .catch((loadError) => { if (active) setError(loadError.message || "Could not load your songs."); });
    return () => { active = false; };
  }, []);

  return (
    <PhoneShell title="My Songs" subtitle="Your previously transcribed MIDI files.">
      <section className="card">
        {error && <p className="error">{error}</p>}
        {!songs && !error && <p className="muted">Loading your songs…</p>}
        {songs?.length === 0 && <p className="muted">You haven’t saved any songs yet.</p>}
        {songs?.map((song) => <SavedSong key={song.id} song={song} />)}
        <button className="secondary" onClick={onBack} type="button"><ArrowLeft size={17}/> Back</button>
      </section>
      <footer className="signed-in">
        <span>{userEmail}</span>
        <button onClick={onLogout} type="button"><LogOut size={16}/> Log out</button>
      </footer>
    </PhoneShell>
  );
}



//admin only, every account with a search bar, tap a name to see their songs and remove them or delete the account
function AdminPage({ onLogout, onMySongs, userEmail }) {
  const [users, setUsers] = useState(null);
  const [search, setSearch] = useState("");
  const [picked, setPicked] = useState(null);  //the user whose songs are open
  const [songs, setSongs] = useState([]);
  const [error, setError] = useState("");

  useEffect(() => { listUsers().then(setUsers).catch((e) => setError(e.message)); }, []);

  async function open(user) {
    setPicked(user); setSongs([]); setError("");
    try { setSongs(await userSongs(user.id)); } catch (e) { setError(e.message); }
  }

  async function remove(song) {
    if (!window.confirm(`Remove "${song.title}" from ${picked.email}'s songs?`)) return;
    try {
      await removeSong(song);
      setSongs(songs.filter((s) => s.id !== song.id));
      setUsers(users.map((u) => u.id === picked.id ? { ...u, songs: u.songs - 1 } : u));
    } catch (e) { setError(e.message); }
  }

  async function eliminate() {
    if (!window.confirm(`Delete ${picked.email}'s account and all their songs? This can't be undone.`)) return;
    try {
      await deleteUser(picked.id);
      setUsers(users.filter((u) => u.id !== picked.id)); setPicked(null);
    } catch (e) { setError(e.message); }
  }

  if (picked) return (
    <PhoneShell title={picked.email} subtitle={`${songs.length} saved ${songs.length === 1 ? "song" : "songs"}`}>
      <section className="card">
        {error && <p className="error">{error}</p>}
        {songs.map((s) => (
          <div className="admin-row" key={s.id}>
            <span>{s.title}</span>
            <button className="remove-file" onClick={() => remove(s)} type="button"><Trash2 size={16}/> Remove</button>
          </div>
        ))}
        <button className="secondary danger" onClick={eliminate} type="button"><UserX size={17}/> Delete account</button>
        <button className="secondary" onClick={() => setPicked(null)} type="button"><ArrowLeft size={17}/> All users</button>
      </section>
    </PhoneShell>
  );

  //leave the admin out of their own list since they cant delete themselves anyway
  const shown = (users || []).filter((u) => u.email !== userEmail && u.email.toLowerCase().includes(search.toLowerCase()));
  return (
    <PhoneShell title="Admin dashboard" subtitle="Every account on the site. Tap a name to see their saved songs.">
      <section className="card">
        <div className="input-wrap admin-search"><Search size={18}/><input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search by email" /></div>
        {error && <p className="error">{error}</p>}
        {!users && !error && <p className="muted">Loading accounts…</p>}
        {users && shown.length === 0 && <p className="muted">{search ? "No accounts match that search." : "No other accounts yet."}</p>}
        {shown.map((u) => (
          <button className="admin-row" key={u.id} onClick={() => open(u)} type="button">
            <span>{u.email}</span><small>{u.songs} {u.songs === 1 ? "song" : "songs"}</small>
          </button>
        ))}
      </section>

      <footer className="signed-in">
        <span>{userEmail}</span>
        <button onClick={onMySongs} type="button"><Music2 size={16}/> My Songs</button>
        <button onClick={onLogout} type="button"><LogOut size={16}/> Log out</button>
      </footer>
    </PhoneShell>
  );
}



function App() {
  const [view, setView] = useState("login");
  const [mySongsReturnView, setMySongsReturnView] = useState("upload");
  const [session, setSession] = useState(null);
  const [result, setResult] = useState(null);
  const [sourceFile, setSourceFile] = useState(null);
  const [loading, setLoading] = useState(false);
  const [savingSong, setSavingSong] = useState(false);
  const [savedSong, setSavedSong] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState("");

  async function handleAuth({ email, password, mode }) {
    setLoading(true); setError("");
    try {
      const data = mode === "register" ? await register(email, password) : await login(email, password);
      //admin comes from supabase app_metadata, the database double checks it on every admin call
      const admin = data.user?.app_metadata?.role === "admin";
      setSession({ token: data.token || data.access_token, email: data.user?.email || email, admin });
      setView(admin ? "admin" : "upload");  //same login for everyone, admins just land on their dashboard instead
    } catch (e) {
      setError(e.message || "Could not sign in.");
    } finally { setLoading(false); }
  }

  async function handleUpload(file) {
    setLoading(true); setError(""); setSourceFile(file); setProgress(0);
    setSavedSong(false); setSaveError("");
    try {
      setResult(await transcribeAudio(file, session?.token, setProgress));
      setView("result");
    } catch (e) {
      setError(e.message || "Conversion failed. Please try again.");
    } finally { setLoading(false); }
  }

  async function handleSaveSong() {
    if (!result || savingSong || savedSong) return;
    setSavingSong(true);
    setSaveError("");
    try {
      const response = await fetch(result.midiUrl);
      if (!response.ok) throw new Error(`Could not read converted MIDI (${response.status}).`);
      const midiBlob = await response.blob();
      const title = result.filename.replace(/\.mid$/i, "");
      await saveSong(title, midiBlob);
      setSavedSong(true);
    } catch (saveFailure) {
      setSaveError(saveFailure.message || "Could not save this song.");
    } finally {
      setSavingSong(false);
    }
  }

  function openMySongs(returnView) {
    setMySongsReturnView(returnView);
    setView("my-songs");
  }

  function logout() {
    if (session?.token) signOut();
    setSession(null); setResult(null); setSourceFile(null); setError(""); setView("login");
  }

  if (view === "tutorial") return <Tutorial midiUrl={result.midiUrl} filename={result.filename} onBack={() => setView("result")} />;
  if (view === "result") return <ResultPage result={result} sourceFile={sourceFile} onTutorial={() => setView("tutorial")} onSaveSong={handleSaveSong} savingSong={savingSong} savedSong={savedSong} saveError={saveError} onMySongs={() => openMySongs("result")} onAgain={() => { if (result?.midiUrl?.startsWith("blob:")) URL.revokeObjectURL(result.midiUrl); setResult(null); setSourceFile(null); setSavedSong(false); setSaveError(""); setView("upload"); }} />;
  if (view === "my-songs") return <MySongsPage onBack={() => setView(mySongsReturnView)} onLogout={logout} userEmail={session?.email} />;
  if (view === "admin") return <AdminPage onLogout={logout} onMySongs={() => openMySongs("admin")} userEmail={session?.email} />;
  if (view === "upload") return <UploadPage onUpload={handleUpload} onMySongs={() => openMySongs("upload")} processing={loading} progress={progress} error={error} onLogout={logout} userEmail={session?.email} />;
  return <LoginPage onSubmit={handleAuth} loading={loading} error={error} />;
}


export default App;
