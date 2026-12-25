import { contacts } from '../data/contacts';
import { profile } from '../data/profile';
import { useT } from '../i18n/strings';
import { Icon } from './icons';

export const asset = (p: string) => `${import.meta.env.BASE_URL}${p}`;

export function CvButton({ className = 'btn', compact = false }: { className?: string; compact?: boolean }) {
  const t = useT();
  return (
    <a className={className} href={asset(profile.cv)} download="Irawan-Agung-Nugroho-CV.pdf" aria-label={t.cv} title={t.cv}>
      <Icon name="download" size={18} />
      {!compact && <span>{t.cv}</span>}
    </a>
  );
}

export function SocialLinks({ ids = ['github', 'linkedin', 'email'] }: { ids?: string[] }) {
  return (
    <>
      {contacts.filter((c) => ids.includes(c.id)).sort((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id)).map((c) => (
        <a key={c.id} className="icon-btn" href={c.href} title={c.label} aria-label={c.label} {...(c.id === 'email' ? {} : { target: '_blank', rel: 'me noopener noreferrer' })}>
          <Icon name={c.id} />
        </a>
      ))}
    </>
  );
}

export function Brand({ small = false }: { small?: boolean }) {
  const t = useT();
  return (
    <div className={small ? 'brand small' : 'brand'}>
      {small ? <strong className="brand-name">{profile.brand}</strong> : <h1 className="brand-name">{profile.brand}</h1>}
      <span className="brand-sub">{t.subtitle}</span>
    </div>
  );
}
