import type { ContactLink } from './types';

export const contacts: ContactLink[] = [
  { id: 'email', label: 'Email', value: 'irawan_agungnugroho@yahoo.com', href: 'mailto:irawan_agungnugroho@yahoo.com', primary: true },
  { id: 'linkedin', label: 'LinkedIn', value: 'linkedin.com/in/irawanagungnugroho', href: 'https://linkedin.com/in/irawanagungnugroho', primary: true },
  { id: 'github', label: 'GitHub', value: 'github.com/irawan19', href: 'https://github.com/irawan19', primary: true },
  { id: 'gitlab', label: 'GitLab', value: 'gitlab.com/irawan19', href: 'https://gitlab.com/irawan19', primary: true },
  { id: 'twitter', label: 'X / Twitter', value: '@IrawanAgungN', href: 'https://twitter.com/IrawanAgungN', primary: false },
  { id: 'facebook', label: 'Facebook', value: 'irawan.a.n', href: 'https://www.facebook.com/irawan.a.n', primary: false },
  { id: 'instagram', label: 'Instagram', value: '@irawanagungnugroho', href: 'https://www.instagram.com/irawanagungnugroho', primary: false },
];

export const getContact = (id: ContactLink['id']) => contacts.find((c) => c.id === id)!;
