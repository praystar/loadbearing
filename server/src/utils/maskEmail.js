/** Shows enough of an address to recognise it, without giving it away: p…@gmail.com */
export function maskEmail(email) {
  const at = email.lastIndexOf('@');
  return `${email.slice(0, 1)}…${email.slice(at)}`;
}
