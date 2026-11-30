import { supabase } from "./supabase";

//admin dashboard, the database checks for the admin role on every call so hiding the button is just for looks (setup is in supabase/admin.sql)

export async function listUsers() {
  const { data, error } = await supabase.rpc("admin_list_users");
  if (error) throw new Error(error.message);
  return data;
}

export async function userSongs(userId) {
  const { data, error } = await supabase.from("songs").select().eq("user_id", userId).order("created_at", { ascending: false });
  if (error) throw new Error(error.message);
  return data;
}

export async function removeSong(song) {
  //file first then the row, if the file part fails the song still shows so the admin can try again
  const file = await supabase.storage.from("midi").remove([song.midi_path]);
  if (file.error) throw new Error(file.error.message);
  const { error } = await supabase.from("songs").delete().eq("id", song.id);
  if (error) throw new Error(error.message);
}

export async function deleteUser(userId) {
  //deleting the account doesnt touch the bucket so clear out their .mid files first
  const songs = await userSongs(userId);
  if (songs.length) {
    const file = await supabase.storage.from("midi").remove(songs.map((s) => s.midi_path));
    if (file.error) throw new Error(file.error.message);
  }
  const { error } = await supabase.rpc("admin_delete_user", { target: userId });
  if (error) throw new Error(error.message);
}
