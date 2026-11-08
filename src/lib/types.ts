// Row types mirroring supabase/migrations/001_schema.sql

export type AppRole = "admin" | "blog_manager" | "marketing_manager" | "registration_manager" | "member";
export type PostStatus = "draft" | "in_review" | "published" | "archived";
export type PublishStatus = "draft" | "published" | "archived";
export type EventScope = "domestic" | "international";
export type FormStatus = "draft" | "open" | "closed" | "archived";
export type SubmissionStatus = "submitted" | "under_review" | "approved" | "rejected" | "waitlisted";

export interface Profile {
  id: string;
  email: string;
  full_name: string | null;
  avatar_url: string | null;
  phone: string | null;
  city: string | null;
  bio: string | null;
  role: AppRole;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface RoleInvite {
  email: string;
  role: AppRole;
  invited_by: string | null;
  accepted_at: string | null;
  created_at: string;
}

export interface BlogCategory {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  created_at: string;
}

export interface BlogPost {
  id: string;
  title: string;
  slug: string;
  excerpt: string | null;
  content: string;
  cover_image: string | null;
  category_id: string | null;
  tags: string[];
  status: PostStatus;
  is_featured: boolean;
  author_id: string | null;
  author_name: string | null;
  seo_title: string | null;
  seo_description: string | null;
  reading_minutes: number | null;
  view_count: number;
  published_at: string | null;
  created_at: string;
  updated_at: string;
  category?: Pick<BlogCategory, "id" | "name" | "slug"> | null;
}

export interface EventPhoto {
  src: string;
  caption?: string;
}

export interface YcpEvent {
  id: string;
  title: string;
  slug: string;
  scope: EventScope;
  category: string | null;
  city: string | null;
  starts_at: string | null;
  ends_at: string | null;
  date_label: string | null;
  summary: string | null;
  content: string;
  cover_image: string | null;
  photos: EventPhoto[];
  status: PublishStatus;
  is_featured: boolean;
  source_url: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export type FieldType =
  | "text" | "textarea" | "email" | "tel" | "number" | "date"
  | "select" | "radio" | "checkboxes" | "consent" | "heading";

export interface FormField {
  id: string;
  type: FieldType;
  label: string;
  required?: boolean;
  placeholder?: string;
  help?: string;
  options?: string[];
}

export interface YcpForm {
  id: string;
  title: string;
  slug: string;
  description: string | null;
  cover_image: string | null;
  form_type: "membership" | "event" | "volunteer" | "conference" | "general";
  event_id: string | null;
  fields: FormField[];
  status: FormStatus;
  opens_at: string | null;
  closes_at: string | null;
  capacity: number | null;
  success_message: string | null;
  allow_multiple: boolean;
  requires_login: boolean;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface FormSubmission {
  id: string;
  form_id: string;
  reference: string;
  user_id: string | null;
  name: string | null;
  email: string | null;
  phone: string | null;
  data: Record<string, unknown>;
  status: SubmissionStatus;
  notes: string | null;
  reviewed_by: string | null;
  reviewed_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface Announcement {
  id: string;
  message: string;
  link_url: string | null;
  link_label: string | null;
  tone: "info" | "highlight" | "urgent";
  is_active: boolean;
  starts_at: string | null;
  ends_at: string | null;
  created_at: string;
}

export interface NewsletterSubscriber {
  id: string;
  email: string;
  name: string | null;
  source: string | null;
  status: "subscribed" | "unsubscribed";
  created_at: string;
}

export interface ContactMessage {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  subject: string | null;
  message: string;
  status: "new" | "read" | "replied" | "archived";
  created_at: string;
}

export interface Faq {
  id: string;
  question: string;
  answer: string;
  sort_order: number;
  is_published: boolean;
}

export interface TeamMember {
  id: string;
  name: string;
  position: string;
  team_group: "leadership" | "executive" | "advisor" | "representative";
  region: string | null;
  photo: string | null;
  bio: string | null;
  sort_order: number;
  is_published: boolean;
}

export interface AuditEntry {
  id: number;
  actor_id: string | null;
  actor_email: string | null;
  action: string;
  table_name: string;
  record_id: string | null;
  summary: string | null;
  created_at: string;
}

// site_settings values
export interface HomepageSettings {
  eyebrow: string;
  headline: string;
  subheadline: string;
  primary_cta_label: string;
  primary_cta_href: string;
  secondary_cta_label: string;
  secondary_cta_href: string;
  hero_image: string;
  stats: { value: string; label: string }[];
}

export interface ContactSettings {
  email: string;
  phone: string;
  address: string;
  maps_url: string;
  socials: Record<string, string>;
}

export interface SeoSettings {
  site_title: string;
  description: string;
}
