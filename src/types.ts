export type Language = 'ka' | 'es' | 'eu';

export const MAX_LENGTHS = {
  id: 128,
  title: 160,
  blogTitle: 180,
  author: 100,
  name: 120,
  email: 120,
  phone: 40,
  ageGroup: 40,
  category: 60,
  dateLabel: 60,
  shortDate: 40,
  pickupDate: 30,
  location: 120,
  excerpt: 1000,
  shortDesc: 1500,
  partnerDesc: 5000,
  materialDesc: 2000,
  bookDesc: 2500,
  eventDesc: 15000,
  blogContent: 15000,
  notes: 500,
  regNotes: 600,
  subject: 150,
  message: 1500,
  url: 500,
  websiteUrl: 300,
  heroSubtitle: 2000,
  programLead: 1500,
  registrationNotice: 1500,
  seoDesc: 320,
  gaId: 32,
  maxGalleryImages: 30,
  aboutRichText: 15000,
  docTitle: 160,
  docDesc: 1500,
  pollQuestion: 240,
  pollDesc: 600,
  pollOption: 140,
  announcementText: 240,
  announcementLinkLabel: 80,
} as const;

export interface Book {
  id: string;
  titleKa: string;
  titleEs?: string;
  titleEu?: string;
  author: string;
  ageGroup: string;
  category: string;
  descriptionKa?: string;
  descriptionEs?: string;
  descriptionEu?: string;
  imageUrl?: string;
  totalCopies: number;
  availableCopies: number;
  status: 'available' | 'reserved' | 'borrowed';
  isPublished: boolean;
  isSeedOnly?: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface BookReservation {
  id: string;
  bookId: string;
  bookTitle: string;
  parentName: string;
  studentName: string;
  contactPhone: string;
  contactEmail: string;
  pickupDate: string;
  notes?: string;
  status: 'pending' | 'approved' | 'borrowed' | 'returned' | 'cancelled';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface StudentRegistration {
  id: string;
  studentName: string;
  age: number;
  georgianLevel: 'beginner' | 'intermediate' | 'fluent';
  parentName: string;
  phone: string;
  email: string;
  notes?: string;
  consent: boolean;
  status: 'new' | 'reviewed' | 'enrolled';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface SchoolEvent {
  id: string;
  titleKa: string;
  titleEs?: string;
  titleEu?: string;
  descriptionKa: string;
  descriptionEs?: string;
  descriptionEu?: string;
  eventType: 'upcoming' | 'completed';
  dateLabel: string;
  eventDate?: string;
  location: string;
  imageUrl?: string;
  isPublished: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CalendarNote {
  id: string;
  titleKa: string;
  titleEs?: string;
  titleEu?: string;
  noteKa?: string;
  noteEs?: string;
  noteEu?: string;
  eventDate: string; // YYYY-MM-DD
  timeLabel?: string;
  noteType: 'meeting' | 'notice' | 'holiday';
  category?: string;
  isPublished: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface BlogPost {
  id: string;
  titleKa: string;
  titleEs?: string;
  titleEu?: string;
  excerptKa: string;
  excerptEs?: string;
  excerptEu?: string;
  contentKa: string;
  contentEs?: string;
  contentEu?: string;
  author: string;
  publishedDate: string;
  imageUrl?: string;
  isPublished: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ElectronicMaterial {
  id: string;
  titleKa: string;
  titleEs?: string;
  titleEu?: string;
  descriptionKa: string;
  descriptionEs?: string;
  descriptionEu?: string;
  subject: 'language' | 'history' | 'geography' | 'culture';
  format: 'PDF' | 'Video' | 'Audio' | 'Worksheet';
  ageGroup: string;
  resourceUrl: string;
  isPublished: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface GalleryItem {
  id: string;
  titleKa: string;
  titleEs?: string;
  titleEu?: string;
  category: 'school' | 'events' | 'library' | 'community';
  dateLabel: string;
  imageUrl: string;
  images?: string[];
  showInAbout?: boolean;
  isPublished: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface PublicDocument {
  id: string;
  titleKa: string;
  titleEs?: string;
  titleEu?: string;
  descriptionKa?: string;
  descriptionEs?: string;
  descriptionEu?: string;
  docType: 'statute' | 'rules' | 'admissions' | 'report' | 'other';
  dateLabel: string;
  documentUrl: string;
  isPublished: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Partner {
  id: string;
  nameKa: string;
  nameEs?: string;
  nameEu?: string;
  descriptionKa: string;
  descriptionEs?: string;
  descriptionEu?: string;
  websiteUrl?: string;
  category: string;
  isPublished: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ContactMessage {
  id: string;
  senderName: string;
  email: string;
  phone?: string;
  subject: string;
  message: string;
  status: 'unread' | 'read' | 'archived';
  createdAt?: unknown;
}

export interface AdminUser {
  id: string;
  email: string;
  name: string;
  role: 'admin' | 'teacher';
  createdAt?: unknown;
}

export interface PollOption {
  labelKa: string;
  labelEs?: string;
  labelEu?: string;
}

export interface PollCounts {
  o0: number;
  o1: number;
  o2: number;
  o3: number;
  o4: number;
  o5: number;
}

export interface PollVoteRecord {
  optionIndex: number;
  createdAt?: unknown;
}

export interface Poll {
  id: string;
  questionKa: string;
  questionEs?: string;
  questionEu?: string;
  descriptionKa?: string;
  descriptionEs?: string;
  descriptionEu?: string;
  options: PollOption[];
  counts: PollCounts;
  totalVotes: number;
  closesAtLabel?: string;
  lastVoterId?: string;
  allowVoting: boolean;
  isPublished: boolean;
  isSeedOnly?: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface SchoolSettings {
  registrationOpen: boolean;
  pollsEnabled?: boolean;
  announcementEnabled?: boolean;
  announcementTextKa?: string;
  announcementTextEs?: string;
  announcementTextEu?: string;
  announcementLinkLabelKa?: string;
  announcementLinkLabelEs?: string;
  announcementLinkLabelEu?: string;
  announcementUrl?: string;
  registrationNoticeKa?: string;
  registrationNoticeEs?: string;
  registrationNoticeEu?: string;
  heroTitleKa?: string;
  heroTitleEs?: string;
  heroTitleEu?: string;
  heroSubtitleKa?: string;
  heroSubtitleEs?: string;
  heroSubtitleEu?: string;
  programLeadKa?: string;
  programLeadEs?: string;
  programLeadEu?: string;
  scheduleKa?: string;
  scheduleEs?: string;
  scheduleEu?: string;
  aboutHistoryKa?: string;
  aboutHistoryEs?: string;
  aboutHistoryEu?: string;
  aboutRulesKa?: string;
  aboutRulesEs?: string;
  aboutRulesEu?: string;
  aboutAdmissionsKa?: string;
  aboutAdmissionsEs?: string;
  aboutAdmissionsEu?: string;
  aboutOtherKa?: string;
  aboutOtherEs?: string;
  aboutOtherEu?: string;
  address?: string;
  phone?: string;
  email?: string;
  facebookUrl?: string;
  youtubeUrl?: string;
  gaMeasurementId?: string;
  seoDescriptionKa?: string;
  seoDescriptionEs?: string;
  seoDescriptionEu?: string;
  updatedAt?: unknown;
}

export interface ToastNotice {
  id: string;
  type: 'success' | 'error' | 'info';
  message: string;
}

export type ChancelleryModule =
  | 'documents'
  | 'correspondence'
  | 'inventory'
  | 'notes'
  | 'finance';

export type CorrespondenceDirection = 'incoming' | 'outgoing';
export type CorrespondenceStatus = 'received' | 'sent' | 'pending' | 'archived';
export type InventoryCondition = 'new' | 'good' | 'repair' | 'writeoff';
export type NoteStatus = 'active' | 'important' | 'done';
export type FinanceEntryType = 'income' | 'expense';
export type FinancePaymentMethod = 'cash' | 'bank' | 'card';
export type FinanceCurrency = 'EUR' | 'GEL' | 'USD';
export type ChancelleryStudentStatus = 'active' | 'paused' | 'graduated';
export type ChancelleryTemplateType =
  | 'enrollment_certificate'
  | 'excursion_consent'
  | 'council_minutes';

export interface ChancelleryAttachment {
  fileId: string;
  name: string;
  mimeType: string;
  webViewLink?: string;
  sizeBytes?: number;
}

export interface ChancelleryEntry {
  id: string;
  module: ChancelleryModule;
  title: string;
  category: string;
  date: string; // YYYY-MM-DD
  summary: string;
  responsible?: string;
  // Correspondence fields
  direction?: CorrespondenceDirection;
  registryNumber?: string;
  counterparty?: string; // Sender or Recipient
  correspondenceStatus?: CorrespondenceStatus;
  // Inventory fields
  inventoryCode?: string;
  quantity?: number;
  condition?: InventoryCondition;
  location?: string;
  // Note fields
  noteStatus?: NoteStatus;
  // Finance fields
  financeType?: FinanceEntryType;
  amount?: number;
  currency?: FinanceCurrency;
  paymentMethod?: FinancePaymentMethod;
  // Linked Google Drive file
  attachment?: ChancelleryAttachment;
  createdAt: string;
  updatedAt: string;
}

export interface TeacherStudentNote {
  id: string;
  date: string; // YYYY-MM-DD
  author: string;
  text: string;
  createdAt: string;
}

export interface ChancelleryStudentRecord {
  id: string;
  sourceRegistrationId?: string;
  studentName: string;
  age: number;
  georgianLevel: 'beginner' | 'intermediate' | 'fluent';
  groupName?: string;
  portalAccountId?: string;
  portalUsername?: string;
  photoUrl?: string;
  showInPublicShowcase?: boolean;
  parentName: string;
  phone: string;
  email: string;
  enrolledDate: string; // YYYY-MM-DD
  status: ChancelleryStudentStatus;
  generalNotes?: string;
  teacherNotes: TeacherStudentNote[];
  attachment?: ChancelleryAttachment;
  createdAt: string;
  updatedAt: string;
}

export interface ChancelleryRegistryFile {
  version: number;
  updatedAt: string;
  entries: ChancelleryEntry[];
  students?: ChancelleryStudentRecord[];
}

export interface DriveWorkspaceFile {
  id: string;
  name: string;
  mimeType: string;
  size?: string;
  modifiedTime?: string;
  webViewLink?: string;
  parents?: string[];
}

export interface ChancelleryFolderMap {
  rootId: string;
  rootWebViewLink?: string;
  documentsId: string;
  correspondenceId: string;
  inventoryId: string;
  notesId: string;
  financeId: string;
  studentsId: string;
  portalId: string;
}

export type StudentAssignmentType = 'document' | 'presentation' | 'homework' | 'message';
export type StudentAssignmentTargetScope = 'all' | 'group' | 'individual';
export type StudentAssignmentConfirmationStatus = 'acknowledged' | 'completed';

export interface StudentPortalAccount {
  id: string;
  username: string;
  displayName: string;
  groupName?: string;
  photoUrl?: string;
  passwordSalt: string;
  passwordVerifier: string;
  lastProof?: string;
  mustChangePassword: boolean;
  isActive: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface PublicStudent {
  id: string;
  displayName: string;
  photoUrl?: string;
  isPublished: boolean;
  isSeedOnly?: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface StudentAssignment {
  id: string;
  title: string;
  message?: string;
  assignmentType: StudentAssignmentType;
  targetScope: StudentAssignmentTargetScope;
  targetGroup?: string;
  targetStudentId?: string;
  targetStudentName?: string;
  targetKeys: string[];
  dueDate?: string;
  driveFileId?: string;
  driveFileName?: string;
  driveMimeType?: string;
  driveWebViewLink?: string;
  authorName: string;
  isPublished: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface StudentAssignmentConfirmation {
  id: string;
  assignmentId: string;
  accountId: string;
  studentUsername: string;
  studentDisplayName: string;
  groupName?: string;
  status: StudentAssignmentConfirmationStatus;
  studentNote?: string;
  attachmentName?: string;
  attachmentMimeType?: string;
  attachmentUrl?: string;
  attachmentDataUrl?: string;
  attachmentSizeBytes?: number;
  confirmedAt?: unknown;
  updatedAt?: unknown;
}

export interface StudentMessage {
  id: string;
  accountId: string;
  studentUsername: string;
  studentDisplayName: string;
  groupName?: string;
  subject: string;
  message?: string;
  attachmentName?: string;
  attachmentMimeType?: string;
  attachmentUrl?: string;
  attachmentDataUrl?: string;
  attachmentSizeBytes?: number;
  status: 'unread' | 'read';
  teacherReply?: string;
  repliedAt?: unknown;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface StudentResetRequest {
  id: string;
  accountId: string;
  username: string;
  note?: string;
  status: 'pending' | 'resolved';
  createdAt?: unknown;
  resolvedAt?: unknown;
}
