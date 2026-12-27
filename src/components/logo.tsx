/** The app's icon and name. The icon is the same drawing as src/app/icon.svg. */
export function Logo() {
  return (
    <span className="logo">
      <svg viewBox="0 0 64 64" aria-hidden="true">
        <rect width="64" height="64" rx="16" fill="#17664c" />
        <rect x="13" y="19" width="26" height="11" rx="5.5" fill="#5dcaa5" />
        <rect x="25" y="34" width="26" height="11" rx="5.5" fill="#fff" />
      </svg>
      Onward
    </span>
  );
}
