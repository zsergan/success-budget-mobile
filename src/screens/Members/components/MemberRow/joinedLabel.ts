const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

// "Joined 12 Mar" on the device's calendar, with the year once it is not this one; null when the server didn't say.
export const joinedLabel = (joinedAt: string | null | undefined, now = new Date()) => {
  if (!joinedAt) return null;

  const date = new Date(joinedAt);
  if (Number.isNaN(date.getTime())) return null;

  const day = `${date.getDate()} ${MONTHS[date.getMonth()]}`;

  return `Joined ${date.getFullYear() === now.getFullYear() ? day : `${day} ${date.getFullYear()}`}`;
};
