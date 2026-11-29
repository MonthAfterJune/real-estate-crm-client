import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { useAuth } from '../../auth/useAuth'
import { documentsService, notesService } from '../../services'
import type { AttachmentEntityType, DocumentCategory, DocumentResponse, NoteResponse } from '../../services'
import { isStaffManager } from '../../routes/roles'
import { workflowError } from './workflowHelpers'

const field = 'w-full rounded-sm border border-line bg-surface px-3 py-2.5 text-[13px] text-ink'
const button = 'cursor-pointer rounded-sm border border-line px-3 py-2 text-[13px] text-secondary disabled:opacity-50'
const categories: DocumentCategory[] = ['ID', 'Offer', 'Contract', 'Title', 'Photo', 'Other']
export default function NotesDocuments({ entityType, entityId, canAppend, targetEditable, targetWon = false }: {
  entityType: AttachmentEntityType; entityId: number; canAppend: boolean; targetEditable: boolean; targetWon?: boolean
}) {
  const { user } = useAuth(), manager = isStaffManager(user?.role)
  const [notes, setNotes] = useState<NoteResponse[]>([]), [documents, setDocuments] = useState<DocumentResponse[]>([])
  const [loading, setLoading] = useState(true), [error, setError] = useState(''), [refreshError, setRefreshError] = useState('')
  const [saving, setSaving] = useState(false), [retry, setRetry] = useState(0), [adding, setAdding] = useState(false)
  const [editing, setEditing] = useState<NoteResponse | null>(null), [uploading, setUploading] = useState(false)
  const [deletingNote, setDeletingNote] = useState<number | null>(null), [deletingDocument, setDeletingDocument] = useState<number | null>(null)
  const [hintTime, setHintTime] = useState(() => Date.now())
  const busy = useRef(false), mounted = useRef(true)
  useEffect(() => { const timer = window.setInterval(() => setHintTime(Date.now()), 30_000); return () => window.clearInterval(timer) }, [])
  useEffect(() => {
    mounted.current = true
    const controller = new AbortController(), options = { signal: controller.signal }
    Promise.all([notesService.getForTarget(entityType, entityId, options), documentsService.getAll(entityType, entityId, options)])
      .then(([noteRows, documentRows]) => { if (!controller.signal.aborted) { setNotes(noteRows); setDocuments(documentRows); setHintTime(Date.now()) } })
      .catch((failure: unknown) => { if (!controller.signal.aborted) setError(workflowError(failure, 'Unable to load notes and documents.')) })
      .finally(() => { if (!controller.signal.aborted) setLoading(false) })
    return () => { mounted.current = false; controller.abort() }
  }, [entityType, entityId, retry])
  async function refresh() {
    try { const [noteRows, documentRows] = await Promise.all([notesService.getForTarget(entityType, entityId), documentsService.getAll(entityType, entityId)]); if (mounted.current) { setNotes(noteRows); setDocuments(documentRows); setRefreshError('') } }
    catch { if (mounted.current) setRefreshError('Your change was saved, but notes and documents could not be refreshed.') }
  }
  async function mutate(work: () => Promise<void>) {
    if (busy.current) return
    busy.current = true; setSaving(true); setError('')
    try { await work() } catch (failure) { if (mounted.current) setError(workflowError(failure, 'Unable to complete this action.')) }
    finally { busy.current = false; if (mounted.current) setSaving(false) }
  }
  function saveNote(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (!user) return
    const body = String(new FormData(event.currentTarget).get('body')).trim()
    if (!body) { setError('Enter a note body.'); return }
    void mutate(async () => {
      const request = { body, authorId: editing?.authorId ?? user.id, entityType: editing?.entityType ?? entityType, entityId: editing?.entityId ?? entityId }
      const row = editing ? await notesService.update(editing.id, request) : await notesService.create(request)
      setNotes(items => [row, ...items.filter(item => item.id !== row.id)]); setEditing(null); setAdding(false); await refresh()
    })
  }
  function upload(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = new FormData(event.currentTarget), file = data.get('file'), category = data.get('category') as DocumentCategory
    if (!(file instanceof File) || !file.size) { setError('Choose a nonempty file.'); return }
    if (file.size > 10_000_000) { setError('Maximum 10 MB (10,000,000 bytes) per file.'); return }
    if (!/\.(pdf|jpe?g|png|docx)$/i.test(file.name)) { setError('Choose a PDF, JPG, PNG or DOCX file.'); return }
    void mutate(async () => { const row = await documentsService.upload(entityType, entityId, category, file); setDocuments(items => [row, ...items]); setUploading(false); await refresh() })
  }
  function download(document: DocumentResponse) {
    void mutate(async () => {
      const blob = await documentsService.download(document.id), url = URL.createObjectURL(blob)
      const link = window.document.createElement('a'); link.href = url; link.download = document.fileName.replace(/[\\/]/g, '_'); link.click()
      window.setTimeout(() => URL.revokeObjectURL(url), 1000)
    })
  }
  return <section aria-label="Notes & documents" data-attachment-target={`${entityType}:${entityId}`} className="min-w-0 space-y-4">
    <h2 className="text-[15px] font-semibold">Notes &amp; documents</h2>
    {loading && <p role="status" className="text-[13px]">Loading notes and documents…</p>}
    {error && <p role="alert" className="text-[13px] text-brick">{error} <button type="button" disabled={saving} onClick={() => { setLoading(true); setError(''); setRetry(n => n + 1) }} className="text-secondary underline">Reload notes and documents</button></p>}
    {refreshError && <p role="status" className="text-[13px]">{refreshError} <button type="button" disabled={saving} onClick={() => { void mutate(refresh) }} className="text-secondary underline">Refresh</button></p>}
    {!canAppend && <p className="text-[13px] text-ink-soft">Read-only attachments. Only the listing agent or Manager/Admin may add notes and documents to this property.</p>}
    {canAppend && <div className="flex flex-wrap gap-2"><button type="button" disabled={saving || loading} onClick={() => { setAdding(true); setEditing(null); setError('') }} className={button}>Add note</button><button type="button" disabled={saving || loading} onClick={() => { setUploading(true); setError('') }} className={button}>Upload document</button></div>}
    {(adding || editing) && <form key={editing?.id ?? 'new'} onSubmit={saveNote} className="space-y-3"><label className="flex flex-col gap-2 text-[13px]">Note body<textarea name="body" required disabled={saving} defaultValue={editing?.body ?? ''} className={`${field} min-h-24`} /></label><div className="flex flex-wrap gap-2"><button disabled={saving} className={button}>{editing ? 'Save changes' : 'Save note'}</button><button type="button" disabled={saving} onClick={() => { setAdding(false); setEditing(null) }} className={button}>{editing ? 'Cancel edit' : 'Cancel note'}</button></div></form>}
    <ul className="space-y-3">{notes.map(note => {
      const maintain = manager || note.authorId === user?.id
      const withinWindow = Number.isFinite(Date.parse(note.createdAt)) && hintTime <= Date.parse(note.createdAt) + 24 * 60 * 60 * 1000
      return <li key={note.id} data-note-id={note.id} className="min-w-0 rounded-sm border border-line p-3 text-[13px] wrap-anywhere"><p className="whitespace-pre-wrap">{note.body}</p><p className="mt-2 text-[12px] text-ink-soft">{note.author?.fullName ?? `User #${note.authorId}`} · {note.createdAt ? new Date(note.createdAt).toLocaleString() : 'Time unavailable'}</p><div className="mt-2 flex flex-wrap gap-3">{maintain && targetEditable && withinWindow && <button type="button" disabled={saving} onClick={() => { setEditing(note); setAdding(false); setError('') }} className="text-secondary underline">Edit note</button>}{maintain && (!targetEditable || !withinWindow) && canAppend && <span>Add a correction as a new note. <button type="button" disabled={saving} onClick={() => { setAdding(true); setEditing(null); setError('') }} className="text-secondary underline">Add correction</button></span>}{maintain && <button type="button" disabled={saving} onClick={() => setDeletingNote(note.id)} className="text-secondary underline">Delete note</button>}</div>{deletingNote === note.id && <div className="mt-3 flex flex-wrap gap-3"><button type="button" disabled={saving} onClick={() => { void mutate(async () => { await notesService.delete(note.id); setNotes(items => items.filter(item => item.id !== note.id)); setDeletingNote(null); if (editing?.id === note.id) setEditing(null); await refresh() }) }} className="text-brick underline">Confirm delete</button><button type="button" disabled={saving} onClick={() => setDeletingNote(null)} className="text-secondary underline">Cancel delete</button></div>}</li>
    })}</ul>
    {!loading && !notes.length && <p className="text-[13px] text-ink-soft">No notes yet.</p>}
    {uploading && canAppend && <form onSubmit={upload} className="space-y-3 rounded-sm border border-line p-3"><p className="text-[13px]">PDF, JPG, PNG or DOCX. Maximum 10 MB (10,000,000 bytes).</p><label className="flex flex-col gap-2 text-[13px]">Category<select name="category" className={field} disabled={saving}>{categories.map(category => <option key={category}>{category}</option>)}</select></label><label className="flex flex-col gap-2 text-[13px]">File<input name="file" type="file" required accept=".pdf,.jpg,.jpeg,.png,.docx" disabled={saving} className={`${field} min-w-0`} /></label><div className="flex flex-wrap gap-2"><button disabled={saving} className={button}>Upload</button><button type="button" disabled={saving} onClick={() => setUploading(false)} className={button}>Cancel upload</button></div></form>}
    <ul className="space-y-3">{documents.map(document => <li key={document.id} data-document-id={document.id} className="min-w-0 rounded-sm border border-line p-3 text-[13px] wrap-anywhere"><p className="font-semibold">{document.fileName}</p><p>{document.category} · Uploaded by User #{document.uploadedById} · {new Date(document.createdAt).toLocaleString()}</p>{targetWon && <p className="mt-2 text-ink-soft">Retained on a Won opportunity</p>}<div className="mt-2 flex flex-wrap gap-3"><button type="button" disabled={saving} onClick={() => download(document)} className="text-secondary underline">Download</button>{!targetWon && (manager || document.uploadedById === user?.id) && <button type="button" disabled={saving} onClick={() => setDeletingDocument(document.id)} className="text-secondary underline">Delete document</button>}</div>{deletingDocument === document.id && !targetWon && <div className="mt-3 flex flex-wrap gap-3"><button type="button" disabled={saving} onClick={() => { void mutate(async () => { await documentsService.delete(document.id); setDocuments(items => items.filter(item => item.id !== document.id)); setDeletingDocument(null); await refresh() }) }} className="text-brick underline">Confirm delete</button><button type="button" disabled={saving} onClick={() => setDeletingDocument(null)} className="text-secondary underline">Cancel delete</button></div>}</li>)}</ul>
    {!loading && !documents.length && <p className="text-[13px] text-ink-soft">No documents yet.</p>}
  </section>
}
