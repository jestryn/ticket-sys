export type Role = 'requester' | 'dev' | 'admin';

export type User = {
  id: string;
  email: string;
  name: string;
  role: Role;
  is_active: boolean;
};

export type Ticket = {
  id: string;
  project_id: string;
  project_name?: string;
  type: string;
  priority: string;
  title: string;
  description: string;
  business_impact_level: string;
  business_impact_detail: string;
  steps_to_reproduce?: string | null;
  expected_behavior?: string | null;
  actual_behavior?: string | null;
  environment?: string | null;
  status: string;
  requester_user_id: string;
  requester_email?: string;
  updated_at: string;
  created_at: string;
  comment_count?: number;
};

export type TicketComment = {
  id: string;
  ticket_id: string;
  visibility: 'public' | 'internal';
  body: string;
  created_at: string;
  author_user_id: string;
  author_email: string;
  author_name: string;
};

export type Attachment = {
  id: string;
  ticket_id: string;
  comment_id: string | null;
  original_name: string;
  mime_type: string;
  size_bytes: number;
  scan_status: string;
  created_at: string;
  uploaded_by_email: string;
  deleted_at: string | null;
  deleted_reason: string | null;
};

export type TicketDetail = Ticket & {
  assignees: Array<{ id: string; email: string; name: string }>;
  history: Array<{
    id: string;
    from_status: string | null;
    to_status: string;
    created_at: string;
    actor_email: string;
  }>;
  attachments: Attachment[];
};

export type ApiError = {
  error: {
    code: string;
    message: string;
    details: unknown;
  };
};
