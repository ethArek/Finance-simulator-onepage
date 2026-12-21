import { batch, type Job } from './batch'
self.onmessage = ({ data }: MessageEvent<Job>) => self.postMessage(batch(data))
