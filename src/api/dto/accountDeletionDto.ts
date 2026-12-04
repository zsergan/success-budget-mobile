// Deletion is managed with a deletion session (`X-Account-Deletion-Token`), never with the access token.
export type AccountLifecycleState = 'active' | 'pending' | 'finalizing' | 'deleted';

export type AccountDeletionMode = 'seven_days' | 'immediate';

export interface DeletionImpactSpace {
  id: number;
  name: string;
  type: string;
}

export interface DeletionKeptSpace extends DeletionImpactSpace {
  role: 'owner' | 'member';
  member_count: number;
  new_owner: { user_id: number; name: string | null } | null;
}

export interface AccountDeletionStatus {
  state: AccountLifecycleState;
  // The session's account while it exists; null in a deleted receipt, absent from servers before it was added.
  user_id?: number | null;
  // The server's clock at the response: the remaining time is `scheduled_for − server_time`, never the device clock.
  server_time: string;
  requested_at: string | null;
  scheduled_for: string | null;
  deleted_at: string | null;
  can_cancel: boolean;
  session_expires_at: string;
  // Null for a deleted account's receipt.
  impact: { deleted_spaces: DeletionImpactSpace[]; kept_spaces: DeletionKeptSpace[] } | null;
}

export interface DeletionSessionPayload {
  email: string;
  password: string;
}

export interface DeletionSessionResponse {
  deletion_token: string;
  expires_at: string;
  // The account the email and password identified, even when it is deleted before the answer.
  user_id?: number;
  status: AccountDeletionStatus;
}

export interface AccountDeletionRequestPayload {
  mode: AccountDeletionMode;
}

// A new ordinary session; tokens from before the deletion was requested stay invalid.
export interface CancelDeletionResponse {
  access_token: string;
  status: AccountDeletionStatus;
}
