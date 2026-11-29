import { apiRequest } from '../http/apiClient'
import type { RequestOptions } from '../http/apiClient'
import type { AttachmentEntityType, DocumentCategory, DocumentResponse } from './types'
export const documentsService = {
  getAll: (entityType: AttachmentEntityType, entityId: number, options?: RequestOptions) => apiRequest<DocumentResponse[]>(`/api/Documents?entityType=${entityType}&entityId=${entityId}`, options),
  getById: (id: number, options?: RequestOptions) => apiRequest<DocumentResponse>(`/api/Documents/${id}`, options),
  upload: (entityType: AttachmentEntityType, entityId: number, category: DocumentCategory, file: File, options?: RequestOptions) => {
    const body = new FormData(); body.set('entityType', entityType); body.set('entityId', String(entityId)); body.set('category', category); body.set('file', file)
    return apiRequest<DocumentResponse>('/api/Documents', { ...options, method: 'POST', body })
  },
  download: (id: number, options?: RequestOptions) => apiRequest<Blob>(`/api/Documents/${id}/download`, { ...options, responseType: 'blob' }),
  delete: (id: number, options?: RequestOptions) => apiRequest<void>(`/api/Documents/${id}`, { ...options, method: 'DELETE' }),
}
