import type { Metadata } from 'next';
import { ShowcaseExperience } from '@/components/showcase/ShowcaseExperience';

export const metadata: Metadata = {
  title: '3D Stadium Tour — Krikbuzz Live',
  description:
    'Interactive scroll-through 3D cricket stadium showcase for Krikbuzz Live with automatic lightweight fallback for mobile and slow devices.',
};

export default function ShowcasePage() {
  return <ShowcaseExperience />;
}
