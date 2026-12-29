import { open, toStages, gpu } from './lib.mjs';
const { b, p, logs } = await open(1600, 900); console.log('GPU', await gpu(p));
await toStages(p); await p.screenshot({ path: process.env.OUT || 'peek.png' }); console.log(logs.slice(0, 8)); await b.close();
