import { siGithub, siGoogle } from 'simple-icons';

/** Brand marks from simple-icons (CC0), used only on the sign-in buttons. */
export default function ProviderIcon({ provider }: { provider: 'github' | 'google' }) {
  const icon = provider === 'github' ? siGithub : siGoogle;
  return (
    <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill={`#${icon.hex}`}>
      <path d={icon.path} />
    </svg>
  );
}
