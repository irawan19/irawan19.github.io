import type { Service } from './types';

export const services: Service[] = [
  { id: 'backend', title: 'Backend development', description: 'APIs and services in Go (Gin) and PHP (Laravel, CodeIgniter), with PostgreSQL, MySQL, Docker and CI/CD.' },
  { id: 'cloud', title: 'Cloud architecture', description: 'AWS, Kubernetes and container-based deployments for high availability, security and scalability.' },
  { id: 'pm', title: 'Project management', description: 'Timeline design, task tracking, sprint management and team coordination.' },
  { id: 'fullstack', title: 'Full-stack web apps', description: 'End-to-end web applications with React, Laravel or Next.js and Go or PHP backends, from design to deployment.' },
  { id: 'mobile', title: 'Mobile & API', description: 'React Native and REST API development for Android and iOS, integrated with an existing backend.' },
  { id: 'devops', title: 'DevOps & CI/CD', description: 'Automated pipelines, deployment automation and infrastructure as code for consistent releases.' },
];
