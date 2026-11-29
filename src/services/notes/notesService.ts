import { createCrudService } from '../http/createCrudService'
import { apiRequest } from '../http/apiClient'
import type { RequestOptions } from '../http/apiClient'
import type { AttachmentEntityType } from '../documents/types'
import type { NoteCreateRequest, NoteResponse, NoteUpdateRequest } from './types'

const crud = createCrudService<
  NoteResponse,
  NoteCreateRequest,
  NoteUpdateRequest
>('/api/Notes')
export const notesService = { ...crud, getForTarget: (entityType: AttachmentEntityType, entityId: number, options?: RequestOptions) => apiRequest<NoteResponse[]>(`/api/Notes?entityType=${entityType}&entityId=${entityId}`, options) }
