import type { Certification } from './types';

/**
 * Only qualifications documented in the original portfolio.
 * `professionalTraining` is empty because no source lists any. Add entries to show the section.
 */
export const certifications: Certification[] = [
  {
    id: 'freecodecamp-front-end',
    title: 'Front End Development Certification',
    issuer: 'freeCodeCamp',
    period: '2017 - Present',
    field: 'Computer Software Engineering',
  },
];

export const professionalTraining: Certification[] = [];
