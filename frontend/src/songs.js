import { supabase } from "./supabase";

//My Songs (US-15): the .mid goes in the midi bucket and a row in the songs table points at it

export async function saveSong(title, midiBlob) {
  const { data: auth, error: authError } = await supabase.auth.getUser();
  if (authError) throw new Error(authError.message);
  if (!auth.user) throw new Error("Log in to save songs.");

  //the bucket only lets a user write inside their own folder, and the time keeps two songs with the same title apart
  const safe = title.replace(/[^\w\- ]/g, "").trim() || "song";
  const midi_path = `${auth.user.id}/${Date.now()}-${safe}.mid`;

  const upload = await supabase.storage.from("midi").upload(midi_path, midiBlob, { contentType: "audio/midi" });
  if (upload.error) throw new Error(upload.error.message);

  //user_id fills itself in on the server
  const { data, error } = await supabase.from("songs").insert({ title, midi_path }).select().single();
  if (error) {
    const cleanup = await supabase.storage.from("midi").remove([midi_path]);
    if (cleanup.error) throw new Error(`${error.message} Also failed to remove the uploaded MIDI: ${cleanup.error.message}`);
    throw new Error(error.message);
  }
  return data;
}

export async function listSongs() {
  //only my own rows, admins can read everyones so without this the admin sees every users songs here
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) throw new Error("Log in to see your songs.");
  const { data, error } = await supabase.from("songs").select().eq("user_id", auth.user.id).order("created_at", { ascending: false });
  if (error) throw new Error(error.message);
  return data;
}

export async function songUrl(midi_path) {
  //gives a blob url that works for the download link and the tutorial page
  const { data, error } = await supabase.storage.from("midi").download(midi_path);
  if (error) throw new Error(error.message);
  return URL.createObjectURL(data);
}
