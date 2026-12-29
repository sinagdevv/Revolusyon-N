import { notFound } from 'next/navigation';
import { VoiceLab } from './VoiceLab';

/** Development-only voice audition: every scripted line, what is recorded, preview with effects and music. */
export default function Page() { if (process.env.NODE_ENV === 'production') notFound(); return <VoiceLab />; }
