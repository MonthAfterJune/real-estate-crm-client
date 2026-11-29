export type AttachmentEntityType = 'Contact' | 'Property' | 'Opportunity'
export type DocumentCategory = 'ID' | 'Offer' | 'Contract' | 'Title' | 'Photo' | 'Other'
export type DocumentResponse = { id: number; entityType: AttachmentEntityType; entityId: number; category: DocumentCategory; fileName: string; uploadedById: number; createdAt: string; updatedAt: string | null; isDeleted: boolean }
