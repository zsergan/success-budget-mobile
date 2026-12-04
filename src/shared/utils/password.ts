export const PASSWORD_MIN_LENGTH = 8;
// bcrypt ignores every byte past the 72nd, so the backend refuses longer passwords.
export const PASSWORD_MAX_BYTES = 72;

export const utf8Length = (text: string) => {
  let bytes = 0;

  for (const char of text) {
    const codePoint = char.codePointAt(0) ?? 0;

    bytes += codePoint < 0x80 ? 1 : codePoint < 0x800 ? 2 : codePoint < 0x10000 ? 3 : 4;
  }

  return bytes;
};

// The backend's rule for a new password; Sign In keeps its older, looser check for existing accounts.
export const getPasswordRules = (password: string) => ({
  length: password.length >= PASSWORD_MIN_LENGTH,
  letter: /[A-Za-z]/.test(password),
  digit: /\d/.test(password),
});

export const isStrongPassword = (password: string) => {
  const rules = getPasswordRules(password);

  return rules.length && rules.letter && rules.digit;
};
