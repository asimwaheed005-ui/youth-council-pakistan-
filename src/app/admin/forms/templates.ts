import { slugify } from "@/lib/utils";
import type { FieldType, FormField, YcpForm } from "@/lib/types";

export const FIELD_TYPES: { type: FieldType; label: string; hint: string }[] = [
  { type: "text", label: "Short text", hint: "Names, cities, single line" },
  { type: "textarea", label: "Long text", hint: "Paragraph answers" },
  { type: "email", label: "Email", hint: "Validated email address" },
  { type: "tel", label: "Phone", hint: "Phone / WhatsApp" },
  { type: "number", label: "Number", hint: "Age, count…" },
  { type: "date", label: "Date", hint: "Calendar picker" },
  { type: "select", label: "Dropdown", hint: "Pick one from a list" },
  { type: "radio", label: "Single choice", hint: "Pick one (buttons)" },
  { type: "checkboxes", label: "Multiple choice", hint: "Pick any" },
  { type: "consent", label: "Consent checkbox", hint: "Agree to terms" },
  { type: "heading", label: "Section heading", hint: "Group questions" },
];

export const CHOICE_TYPES: FieldType[] = ["select", "radio", "checkboxes"];

export const fieldTypeLabel = (t: FieldType) => FIELD_TYPES.find((f) => f.type === t)?.label ?? t;

/** Stable id: slugified label + short random suffix. Never regenerated after creation. */
export function newFieldId(label: string, type: FieldType) {
  const base = slugify(label).slice(0, 28) || type;
  return `${base}-${Math.random().toString(36).slice(2, 6)}`;
}

export function makeField(type: FieldType, partial: Partial<FormField> = {}): FormField {
  const defaults: Record<FieldType, string> = {
    text: "Short answer", textarea: "Your answer", email: "Email address", tel: "Phone number", number: "Number",
    date: "Date", select: "Choose one", radio: "Choose one", checkboxes: "Choose all that apply",
    consent: "I agree to the terms and privacy notice.", heading: "New section",
  };
  const label = partial.label ?? defaults[type];
  return {
    id: newFieldId(label, type),
    type,
    label,
    required: partial.required ?? (type === "consent"),
    ...(CHOICE_TYPES.includes(type) ? { options: partial.options ?? ["Option 1", "Option 2"] } : {}),
    ...(partial.placeholder ? { placeholder: partial.placeholder } : {}),
    ...(partial.help ? { help: partial.help } : {}),
  };
}

const f = (type: FieldType, label: string, extra: Partial<FormField> = {}) => makeField(type, { label, ...extra });

export interface FormTemplate {
  key: string;
  name: string;
  description: string;
  form_type: YcpForm["form_type"];
  title: string;
  success_message: string;
  fields: () => FormField[];
}

export const FORM_TEMPLATES: FormTemplate[] = [
  {
    key: "blank",
    name: "Blank form",
    description: "Start from scratch with just name and email.",
    form_type: "general",
    title: "Untitled form",
    success_message: "Thank you! We have received your response.",
    fields: () => [f("text", "Full name", { required: true }), f("email", "Email address", { required: true })],
  },
  {
    key: "event",
    name: "Event registration",
    description: "Attendee details, organisation, dietary needs, consent.",
    form_type: "event",
    title: "Event registration",
    success_message: "You're registered! We'll email you the event details closer to the date.",
    fields: () => [
      f("text", "Full name", { required: true }),
      f("email", "Email address", { required: true }),
      f("tel", "Phone / WhatsApp", { required: true }),
      f("text", "City", { required: true }),
      f("text", "University / organisation"),
      f("radio", "How will you attend?", { required: true, options: ["In person", "Online"] }),
      f("select", "How did you hear about this event?", { options: ["Social media", "Friend", "University", "YCP member", "Other"] }),
      f("textarea", "Accessibility or dietary requirements"),
      f("consent", "I agree that photos taken at the event may be used by YCP.", { required: true }),
    ],
  },
  {
    key: "volunteer",
    name: "Volunteer sign-up",
    description: "Skills, availability and areas of interest.",
    form_type: "volunteer",
    title: "Volunteer with YCP",
    success_message: "Thanks for volunteering! Our team will be in touch when a matching opportunity comes up.",
    fields: () => [
      f("text", "Full name", { required: true }),
      f("email", "Email address", { required: true }),
      f("tel", "Phone / WhatsApp", { required: true }),
      f("text", "City", { required: true }),
      f("checkboxes", "Where would you like to help?", { required: true, options: ["Event management", "Social media & design", "Research & writing", "Community outreach", "Photography & video"] }),
      f("select", "Availability", { required: true, options: ["A few hours a month", "A few hours a week", "Event days only"] }),
      f("textarea", "Tell us a little about yourself"),
      f("consent", "I agree that YCP may contact me about volunteering opportunities.", { required: true }),
    ],
  },
  {
    key: "membership",
    name: "Membership (basic)",
    description: "Personal details, background, interests and motivation.",
    form_type: "membership",
    title: "Membership application",
    success_message: "Thank you for applying! Our membership team will review your application and contact you by email.",
    fields: () => [
      f("heading", "Personal information"),
      f("text", "Full name", { required: true }),
      f("email", "Email address", { required: true }),
      f("tel", "Phone number"),
      f("date", "Date of birth"),
      f("radio", "Gender", { options: ["Male", "Female", "Prefer not to say"] }),
      f("text", "City", { required: true }),
      f("heading", "Background"),
      f("radio", "Current status", { required: true, options: ["Student", "Professional", "Entrepreneur", "Other"] }),
      f("text", "Institution / organisation"),
      f("checkboxes", "Areas of interest", { options: ["Leadership", "Climate action", "Youth diplomacy", "Education & research", "Policy & advocacy", "Event management"] }),
      f("textarea", "Why do you want to join Youth Council Pakistan?", { required: true }),
      f("consent", "I agree to follow the values and code of conduct of Youth Council Pakistan.", { required: true }),
    ],
  },
  {
    key: "conference",
    name: "Conference application",
    description: "Delegate application with motivation, passport & CV link.",
    form_type: "conference",
    title: "Conference delegate application",
    success_message: "Your application has been received. Shortlisted delegates will be contacted by email.",
    fields: () => [
      f("heading", "Applicant"),
      f("text", "Full name (as on passport)", { required: true }),
      f("email", "Email address", { required: true }),
      f("tel", "Phone / WhatsApp", { required: true }),
      f("date", "Date of birth", { required: true }),
      f("text", "Nationality", { required: true }),
      f("radio", "Do you hold a valid passport?", { required: true, options: ["Yes", "No", "Applied for one"] }),
      f("heading", "Profile"),
      f("text", "University / organisation", { required: true }),
      f("text", "Link to CV or LinkedIn profile", { placeholder: "https://" }),
      f("textarea", "Why should you be selected as a delegate?", { required: true, help: "Maximum 300 words." }),
      f("radio", "Can you self-fund travel if required?", { options: ["Yes", "Partially", "No"] }),
      f("consent", "I confirm the information provided is accurate.", { required: true }),
    ],
  },
];
