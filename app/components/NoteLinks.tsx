import { Link } from "react-router";
import { notePath, type Note } from "~/wiki";

export function NoteLinks({ notes }: { notes: Note[] }) {
  return <ul className="note-links">
    {notes.map((note) => <li key={note.slug}><Link to={notePath(note.slug)}>{note.title}</Link></li>)}
  </ul>;
}
