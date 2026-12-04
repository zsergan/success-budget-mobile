export interface ProfileResponse {
  id: number;
  email: string;
  name: string;
  // The last password change or completed reset; null when the server doesn't know (never the registration date).
  // Missing from servers before the account lifecycle.
  password_changed_at?: string | null;
}

// The caller's own name; the server trims it and allows 1–255 characters.
export interface UpdateProfilePayload {
  name: string;
}

// Neither password is trimmed; only the new one has to meet the sign-up rules.
export interface PasswordChangePayload {
  current_password: string;
  new_password: string;
}
