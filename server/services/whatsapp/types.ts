export type WhatsAppProviderId = 'meta' | 'wati';

export type WhatsAppOutboxStatus =
  | 'QUEUED'
  | 'PROCESSING'
  | 'ACCEPTED'
  | 'SENT'
  | 'DELIVERED'
  | 'READ'
  | 'FAILED'
  | 'SUPPRESSED'
  | 'CANCELLED';

export type WhatsAppFailureCategory =
  | ''
  | 'AUTH'
  | 'PERMISSION'
  | 'INVALID_TEMPLATE'
  | 'INVALID_RECIPIENT'
  | 'RATE_LIMIT'
  | 'SERVER_ERROR'
  | 'UNKNOWN_OUTCOME'
  | 'WINDOW_EXPIRED'
  | 'NOT_CONFIGURED';

export type WhatsAppAutomationEvent =
  | 'ORDER_CONFIRMATION'
  | 'PAYMENT_RECEIPT'
  | 'PRODUCTION_PROGRESS'
  | 'TRIAL_READY'
  | 'READY_FOR_PICKUP'
  | 'DISPATCHED'
  | 'DELIVERED'
  | 'BALANCE_REMINDER'
  | 'APPOINTMENT_CONFIRMATION'
  | 'APPOINTMENT_REMINDER'
  | 'APPOINTMENT_CANCELLATION';

export interface TemplateParameterItem {
  name: string;
  value: string;
}

export interface SendTemplateMessageRequest {
  recipientPhone: string;
  templateName: string;
  language?: string;
  broadcastName?: string;
  localMessageId?: string;
  parameters: TemplateParameterItem[];
  fallbackBody?: string;
}

export interface SendSessionMessageRequest {
  recipientPhone: string;
  text: string;
  mediaUrl?: string;
  mediaType?: 'image' | 'document';
  mediaFilename?: string;
  interactive?: {
    bodyText: string;
    buttons?: Array<{ id: string; title: string }>;
  };
}

export interface NormalizedProviderResult {
  ok: boolean;
  provider: WhatsAppProviderId;
  status: 'ACCEPTED' | 'SENT' | 'DELIVERED' | 'READ' | 'FAILED';
  providerMessageId: string;
  httpStatus: number;
  failureCategory: WhatsAppFailureCategory;
  errorMessage: string;
  retryable: boolean;
  unknownOutcome: boolean;
  raw?: unknown;
}

export interface ProviderMessageStatusResult {
  found: boolean;
  status: WhatsAppOutboxStatus;
  providerMessageId: string;
  errorMessage?: string;
  raw?: unknown;
}

export interface WebhookVerificationInput {
  rawBody: string;
  headers: Record<string, string | string[] | undefined>;
  webhookToken?: string;
}

export interface WebhookVerificationResult {
  verified: boolean;
  reason?: string;
}

export interface WhatsAppProviderHealth {
  ok: boolean;
  provider: WhatsAppProviderId;
  apiVersion?: string;
  phoneNumberId?: string;
  businessAccountId?: string;
  verifiedName?: string;
  displayPhoneNumber?: string;
  qualityRating?: string;
  message: string;
}

export interface WhatsAppProvider {
  readonly id: WhatsAppProviderId;
  isConfigured(): boolean;
  testConnection(): Promise<{ ok: boolean; channel: string; message: string }>;
  getProviderHealth?(): Promise<WhatsAppProviderHealth>;
  sendTemplateMessage(req: SendTemplateMessageRequest): Promise<NormalizedProviderResult>;
  sendSessionMessage(req: SendSessionMessageRequest): Promise<NormalizedProviderResult>;
  getMessageStatus(providerMessageId: string, recipientPhone?: string): Promise<ProviderMessageStatusResult>;
  verifyWebhook(input: WebhookVerificationInput): WebhookVerificationResult;
  normalizeProviderResponse(rawResponse: unknown, httpStatus: number): NormalizedProviderResult;
}
