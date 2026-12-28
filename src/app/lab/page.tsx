import { notFound } from 'next/navigation';
import Lab from './Lab';
/** Model viewer for checking fighters. Development only. */
export default function Page() { if (process.env.NODE_ENV === 'production') notFound(); return <Lab />; }
