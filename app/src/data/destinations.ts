export type DestinationId = 'profile' | 'career' | 'skills' | 'projects' | 'education' | 'contact';

export interface Destination {
  id: DestinationId;
  number: string;
  name: string;
  subtitle: { en: string; id: string };
  color: string;
}

export const destinations: Destination[] = [
  { id: 'profile', number: '01', name: 'Profile HQ', subtitle: { en: 'About me', id: 'Tentang saya' }, color: '#ffffff' },
  { id: 'career', number: '02', name: 'Career Tower', subtitle: { en: 'Career journey', id: 'Perjalanan karier' }, color: '#ffd9a0' },
  { id: 'skills', number: '03', name: 'Skill Lab', subtitle: { en: 'Skills & technology', id: 'Keahlian & teknologi' }, color: '#ffb454' },
  { id: 'projects', number: '04', name: 'Project Museum', subtitle: { en: 'Project catalog', id: 'Katalog proyek' }, color: '#ff9f43' },
  { id: 'education', number: '05', name: 'Education Center', subtitle: { en: 'Education & certification', id: 'Pendidikan & sertifikasi' }, color: '#ffe6c2' },
  { id: 'contact', number: '06', name: 'Contact Station', subtitle: { en: 'Get in touch', id: 'Hubungi saya' }, color: '#ffc570' },
];

export const getDestination = (id: DestinationId) => destinations.find((d) => d.id === id)!;
