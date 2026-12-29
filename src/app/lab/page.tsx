import { notFound } from 'next/navigation';
import Bout from './Bout';
import Lab from './Lab';
import Reel from './Reel';
/** Model viewer and a shortcut into a fight, for checking. Development only. */
export default async function Page({ searchParams }: { searchParams: Promise<{ fight?: string; ult?: string }> }) { if (process.env.NODE_ENV === 'production') notFound(); const { fight, ult } = await searchParams; return ult ? <Reel q={ult} /> : fight ? <Bout q={fight} /> : <Lab />; }
