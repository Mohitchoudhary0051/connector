export type UserRole = "admin" | "member";

export interface Domain {
  id: string;
  name: string;
  slug: string;
  description: string;
  created_by: string | null;
  created_at: string;
}

export interface Profile {
  id: string;
  email: string | null;
  full_name: string;
  avatar_url: string | null;
  year_semester: string;
  branch: string;
  main_domain_id: string | null;
  skills: string[];
  bio: string;
  can_help_with: string;
  want_to_learn: string;
  open_to_mentoring: boolean;
  looking_for_guidance: boolean;
  role: UserRole;
  is_suspended: boolean;
  onboarding_completed: boolean;
  created_at: string;
  updated_at: string;
  main_domain?: Domain | null;
}

export type ChatRoomType = "general" | "domain" | "dm";

export interface ChatRoom {
  id: string;
  type: ChatRoomType;
  domain_id: string | null;
  name: string | null;
  slug: string | null;
  description: string;
  dm_key: string | null;
  created_by: string | null;
  last_message_at: string;
  created_at: string;
}

export interface MessageReaction {
  id: string;
  message_id: string;
  user_id: string;
  emoji: string;
  created_at: string;
}

export interface ChatMessage {
  id: string;
  room_id: string;
  sender_id: string;
  content: string;
  attachment_url: string | null;
  attachment_name: string | null;
  attachment_type: "image" | "file" | null;
  attachment_mime: string | null;
  attachment_size: number | null;
  reply_to_id: string | null;
  is_deleted: boolean;
  deleted_by: string | null;
  created_at: string;
  sender?: Pick<Profile, "id" | "full_name" | "avatar_url" | "year_semester" | "branch" | "role"> | null;
  reply_to?: {
    id: string;
    content: string;
    attachment_name: string | null;
    is_deleted: boolean;
    sender?: Pick<Profile, "id" | "full_name"> | null;
  } | null;
  reactions?: MessageReaction[];
}

export type MaterialType = "pdf" | "note" | "image" | "link";

export interface Material {
  id: string;
  domain_id: string;
  uploader_id: string;
  title: string;
  description: string;
  material_type: MaterialType;
  file_url: string | null;
  file_name: string | null;
  file_size: number | null;
  external_url: string | null;
  tags: string[];
  is_removed: boolean;
  created_at: string;
  uploader?: Pick<Profile, "id" | "full_name" | "avatar_url" | "year_semester" | "branch"> | null;
  domain?: Pick<Domain, "id" | "name" | "slug"> | null;
  is_bookmarked?: boolean;
}

export interface Report {
  id: string;
  reporter_id: string;
  target_type: "message" | "material" | "profile";
  target_id: string;
  reason: string;
  details: string;
  status: "open" | "resolved" | "dismissed";
  resolved_by: string | null;
  created_at: string;
  resolved_at: string | null;
}

