export type Language = 'en' | 'fr' | 'ar';

export type UserRole = 'FOUNDER' | 'ADMIN' | 'TEAM_MEMBER' | 'AI_AGENT' | 'CLIENT';

export type PricingType = 'FIXED' | 'STARTING_AT' | 'QUOTATION_ONLY';

export type PaymentMethod = 'CCP' | 'PAYPAL' | 'UNDECIDED';

export type PaymentStatus =
  | 'UNPAID'
  | 'AWAITING_RECEIPT'
  | 'PENDING_VERIFICATION'
  | 'CONFIRMED'
  | 'REJECTED'
  | 'PARTIAL';

export type OrderPriority = 'LOW' | 'NORMAL' | 'HIGH' | 'URGENT';

export type OrderStatus =
  | 'NEW_REQUEST'
  | 'UNDER_REVIEW'
  | 'WAITING_FOR_INFORMATION'
  | 'QUOTATION_PREPARATION'
  | 'QUOTATION_SENT'
  | 'CLIENT_ACCEPTED_QUOTATION'
  | 'AWAITING_PAYMENT'
  | 'PAYMENT_SUBMITTED'
  | 'PAYMENT_VERIFICATION'
  | 'PAYMENT_CONFIRMED'
  | 'IN_PRODUCTION'
  | 'QUALITY_REVIEW'
  | 'CORRECTION_REQUIRED'
  | 'PREVIEW_READY'
  | 'PREVIEW_SENT'
  | 'AWAITING_FINAL_PAYMENT'
  | 'READY_FOR_DELIVERY'
  | 'DELIVERY_IN_PROGRESS'
  | 'DELIVERED'
  | 'DELIVERY_FAILED'
  | 'REFUSED'
  | 'BLOCKED'
  | 'CANCELLED';

export type TaskStatus =
  | 'ASSIGNED'
  | 'ACCEPTED'
  | 'IN_PROGRESS'
  | 'WAITING_FOR_REVIEW'
  | 'CORRECTION_REQUIRED'
  | 'COMPLETED'
  | 'BLOCKED';

export type AgentKey =
  | 'RECEPTION_AGENT'
  | 'PROJECT_MANAGER_AGENT'
  | 'RESEARCH_DOCUMENT_AGENT'
  | 'VISUAL_PRODUCTION_AGENT'
  | 'VIDEO_PRODUCTION_AGENT'
  | 'WEB_APP_AGENT'
  | 'QUALITY_CONTROL_AGENT';

export interface UserProfile {
  uid: string;
  email: string;
  emailVerified: boolean;
  role: UserRole;
  displayName?: string;
  preferredLanguage: Language;
  createdAt: string;
  updatedAt: string;
}

export interface ClientProfile {
  uid: string;
  firstName: string;
  lastName: string;
  country: string;
  email: string;
  emailVerified: boolean;
  phone?: string;
  whatsapp?: string;
  preferredLanguage: Language;
  createdAt: string;
  updatedAt: string;
}

export interface ServiceItem {
  id: string;
  orderIndex?: number;
  category: string;
  nameEn: string;
  nameFr?: string;
  nameAr?: string;
  descriptionEn?: string;
  descriptionFr?: string;
  descriptionAr?: string;
  pricingType: PricingType;
  price?: number | null;
  currency: string;
  requiredInfo?: string;
  optionalInfo?: string;
  supportedFormats?: string;
  estimatedDeliveryDays?: string;
  specialInstructions?: string;
  available: boolean;
  imageUrl?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ReferenceFileMeta {
  name: string;
  mimeType: string;
  size: number;
  storageRef: string;
  uploadedAt: string;
}

export interface OrderRecord {
  id: string;
  orderNumber: string;
  clientId: string;
  clientName: string;
  clientEmail: string;
  clientEmailVerified: boolean;
  serviceId: string;
  serviceName: string;
  serviceCategory?: string;
  description: string;
  desiredOutputFormat?: string;
  preferredLanguage: Language;
  deadline?: string;
  optionalBudget?: string;
  additionalInstructions?: string;
  paymentMethod: PaymentMethod;
  status: OrderStatus;
  paymentStatus: PaymentStatus;
  priority: OrderPriority;
  assignedLabel?: string;
  quotedAmount?: number | null;
  currency?: string;
  dayKey: string;
  aiSummary?: string;
  aiComplexity?: string;
  aiMissingInfo?: string;
  referenceFiles?: ReferenceFileMeta[];
  audioTranscript?: string;
  followUpAnswer?: string;
  previewApprovedAt?: string;
  previewRevisionNote?: string;
  driveFolderPath?: string;
  completedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface QuotationRecord {
  id: string;
  orderId: string;
  orderNumber: string;
  clientId: string;
  scope: string;
  deliverables: string;
  amount: number;
  currency: string;
  estimatedDeliveryDate?: string;
  paymentTerms: string;
  expirationDate?: string;
  status: 'DRAFT' | 'PENDING_FOUNDER_APPROVAL' | 'SENT' | 'ACCEPTED' | 'DECLINED';
  approvedBy?: string;
  clientNote?: string;
  createdAt: string;
  updatedAt: string;
}

export interface PaymentRecord {
  id: string;
  orderId: string;
  orderNumber: string;
  clientId: string;
  method: 'CCP' | 'PAYPAL';
  amount: number;
  currency: string;
  referenceNumber?: string;
  paymentDate?: string;
  status: 'SUBMITTED' | 'VERIFICATION_REQUIRED' | 'CONFIRMED' | 'REJECTED';
  verifiedBy?: string;
  verifiedAt?: string;
  rejectionReason?: string;
  createdAt: string;
  updatedAt: string;
}

export interface PaymentReceiptRecord {
  id: string;
  orderId: string;
  paymentId: string;
  clientId: string;
  referenceNumber: string;
  amountPaid: number;
  currency?: string;
  paymentDate: string;
  fileName: string;
  mimeType?: string;
  fileSize?: number;
  storageRef?: string;
  status: 'PENDING_VERIFICATION' | 'CONFIRMED' | 'REJECTED';
  createdAt: string;
}

export interface ProductionTaskRecord {
  id: string;
  orderId: string;
  title: string;
  description?: string;
  assigneeType: 'AI_AGENT' | 'TEAM_MEMBER';
  assigneeId: string;
  assigneeLabel?: string;
  status: TaskStatus;
  deliverableRef?: string;
  dueDate?: string;
  errorNote?: string;
  createdAt: string;
  updatedAt: string;
}

export interface AgentExecutionRecord {
  id: string;
  orderId: string;
  agentKey: string;
  taskId?: string;
  status: 'RUNNING' | 'COMPLETED' | 'FAILED' | 'BLOCKED';
  summary?: string;
  error?: string;
  attempt: number;
  createdAt: string;
}

export interface TeamMemberRecord {
  id: string;
  memberEmail: string;
  memberName: string;
  specialty: string;
  active: boolean;
  createdAt: string;
}

export interface AdminAllowlistRecord {
  id: string;
  email: string;
  role: 'ADMIN' | 'TEAM_MEMBER';
  permissions?: string[];
  active: boolean;
  addedBy: string;
  createdAt: string;
}

export interface DeliverableRecord {
  id: string;
  orderId: string;
  clientId: string;
  fileName: string;
  displayName?: string;
  format: string;
  storageRef?: string;
  downloadUrl?: string;
  fileSize?: number;
  approvedByFounder: boolean;
  releasedToClient: boolean;
  releasedAt?: string;
  createdAt: string;
}

export interface PreviewRecord {
  id: string;
  orderId: string;
  clientId: string;
  caption?: string;
  watermarkText: string;
  previewUrl?: string;
  approvedByFounder: boolean;
  sentToClient: boolean;
  slot: number;
  clientDecision?: 'APPROVED' | 'REVISION_REQUESTED';
  clientNote?: string;
  decidedAt?: string;
  resentAt?: string;
  createdAt: string;
}

export interface DeliveryRecord {
  id: string;
  orderId: string;
  orderNumber: string;
  clientId: string;
  recipientEmail: string;
  method: 'EMAIL' | 'EXPIRING_LINK' | 'ZIP_DOWNLOAD';
  status: 'PENDING' | 'DELIVERED' | 'FAILED' | 'UNCONFIGURED';
  providerResponse?: string;
  idempotencyKey: string;
  createdAt: string;
}

export interface NotificationRecord {
  id: string;
  recipientId: string;
  title: string;
  message: string;
  orderId?: string;
  severity: 'INFO' | 'WARNING' | 'URGENT' | 'SUCCESS';
  read: boolean;
  createdAt: string;
}

export interface EmailLogRecord {
  id: string;
  orderId?: string;
  template: string;
  recipient: string;
  status: 'SENT' | 'FAILED' | 'UNCONFIGURED';
  detail?: string;
  createdAt: string;
}

export interface BusinessExpenseRecord {
  id: string;
  orderId?: string;
  category: 'PRODUCTION_COST' | 'TRANSACTION_FEE' | 'TEAM_EXPENSE' | 'REFUND' | 'SOFTWARE';
  description: string;
  amount: number;
  currency: string;
  incurredDate: string;
  recordedBy: string;
  createdAt: string;
}

export interface SystemSettingRecord {
  key: string;
  businessName?: string;
  supportEmail?: string;
  defaultLanguage?: Language;
  timezone?: string;
  previewWatermark?: string;
  ccpEnabled?: boolean;
  ccpInstructions?: string;
  paypalEnabled?: boolean;
  paypalAccountLabel?: string;
  maxUploadMb?: number;
  agentConfigs?: Record<string, boolean>;
  updatedAt: string;
}

export interface AuditLogRecord {
  id: string;
  actorId: string;
  actorEmail?: string;
  action: string;
  entityType: string;
  entityId: string;
  detail?: string;
  createdAt: string;
}

export interface IntegrationStatus {
  gemini: { configured: boolean; label: string; detail: string };
  email: { configured: boolean; label: string; detail: string };
  googleDrive: { configured: boolean; label: string; detail: string };
  paypal: { configured: boolean; label: string; detail: string };
}

export const FOUNDER_EMAIL = 'machetbrahim1980@gmail.com';

export const ALLOWED_ORDER_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  NEW_REQUEST: ['UNDER_REVIEW', 'WAITING_FOR_INFORMATION', 'QUOTATION_PREPARATION', 'REFUSED', 'CANCELLED'],
  UNDER_REVIEW: ['WAITING_FOR_INFORMATION', 'QUOTATION_PREPARATION', 'REFUSED', 'BLOCKED', 'CANCELLED'],
  WAITING_FOR_INFORMATION: ['UNDER_REVIEW', 'QUOTATION_PREPARATION', 'REFUSED', 'CANCELLED'],
  QUOTATION_PREPARATION: ['QUOTATION_SENT', 'WAITING_FOR_INFORMATION', 'REFUSED', 'CANCELLED'],
  QUOTATION_SENT: ['CLIENT_ACCEPTED_QUOTATION', 'QUOTATION_PREPARATION', 'CANCELLED', 'REFUSED'],
  CLIENT_ACCEPTED_QUOTATION: ['AWAITING_PAYMENT', 'PAYMENT_SUBMITTED', 'IN_PRODUCTION', 'CANCELLED'],
  AWAITING_PAYMENT: ['PAYMENT_SUBMITTED', 'PAYMENT_VERIFICATION', 'PAYMENT_CONFIRMED', 'CANCELLED'],
  PAYMENT_SUBMITTED: ['PAYMENT_VERIFICATION', 'PAYMENT_CONFIRMED', 'AWAITING_PAYMENT', 'BLOCKED'],
  PAYMENT_VERIFICATION: ['PAYMENT_CONFIRMED', 'AWAITING_PAYMENT', 'BLOCKED'],
  PAYMENT_CONFIRMED: ['IN_PRODUCTION', 'READY_FOR_DELIVERY', 'DELIVERY_IN_PROGRESS'],
  IN_PRODUCTION: ['QUALITY_REVIEW', 'BLOCKED', 'CORRECTION_REQUIRED'],
  QUALITY_REVIEW: ['PREVIEW_READY', 'CORRECTION_REQUIRED', 'READY_FOR_DELIVERY', 'BLOCKED'],
  CORRECTION_REQUIRED: ['IN_PRODUCTION', 'QUALITY_REVIEW', 'BLOCKED'],
  PREVIEW_READY: ['PREVIEW_SENT', 'AWAITING_FINAL_PAYMENT', 'CORRECTION_REQUIRED', 'QUALITY_REVIEW'],
  PREVIEW_SENT: ['AWAITING_FINAL_PAYMENT', 'READY_FOR_DELIVERY', 'CORRECTION_REQUIRED', 'PAYMENT_SUBMITTED'],
  AWAITING_FINAL_PAYMENT: ['PAYMENT_SUBMITTED', 'PAYMENT_VERIFICATION', 'PAYMENT_CONFIRMED', 'CORRECTION_REQUIRED', 'READY_FOR_DELIVERY'],
  READY_FOR_DELIVERY: ['DELIVERY_IN_PROGRESS', 'DELIVERED', 'DELIVERY_FAILED', 'AWAITING_FINAL_PAYMENT'],
  DELIVERY_IN_PROGRESS: ['DELIVERED', 'DELIVERY_FAILED', 'BLOCKED'],
  DELIVERED: [],
  DELIVERY_FAILED: ['DELIVERY_IN_PROGRESS', 'READY_FOR_DELIVERY', 'BLOCKED'],
  REFUSED: [],
  BLOCKED: ['UNDER_REVIEW', 'IN_PRODUCTION', 'QUALITY_REVIEW', 'READY_FOR_DELIVERY', 'CANCELLED'],
  CANCELLED: [],
};
