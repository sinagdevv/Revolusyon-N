import { notFound } from 'next/navigation';
import Bout from './Bout';
import Lab from './Lab';
/** Model viewer and a shortcut into a fight, for checking. Development only. */
export default async function Page({ searchParams }: { searchParams: Promise<{ fight?: string }> }) { if (process.env.NODE_ENV === 'production') notFound(); const { fight } = await searchParams; return fight ? <Bout q={fight} /> : <Lab />; }
