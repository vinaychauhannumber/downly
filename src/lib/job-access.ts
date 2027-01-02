import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import type { NextRequest, NextResponse } from 'next/server';
import { getJob } from './media-worker';
import { isJobId } from './media-policy';

const cookieName = (id: string) => '__Host-downly-' + id;
const digest = (token: string) => createHash('sha256').update(token).digest();

export function newOwner() {
  // A random bearer credential, never a user password. Only the digest
  // travels to the worker. Separate cookies allow simultaneous first jobs.
  const token = randomBytes(32).toString('hex');
  return {
    ownerHash: digest(token).toString('hex'),
    grant(response: NextResponse, id: string) {
      response.cookies.set(cookieName(id), token, {
        secure: true,
        httpOnly: true,
        sameSite: 'strict',
        path: '/',
        maxAge: 3600,
      });
      response.headers.set('Cache-Control', 'private, no-store');
      return response;
    },
  };
}

const permissions = {
  visitor: new Set<string>(),
  owner: new Set(['status', 'file']),
};

export function authorizedJob(
  request: NextRequest,
  id: string,
  action: 'status' | 'file',
) {
  if (!isJobId(id)) return;
  const token = request.cookies.get(cookieName(id))?.value;
  if (!token || !/^[a-f0-9]{64}$/.test(token)) return;
  const job = getJob(id);
  if (!job?.ownerHash || !/^[a-f0-9]{64}$/.test(job.ownerHash)) return;
  const role = timingSafeEqual(digest(token), Buffer.from(job.ownerHash, 'hex'))
    ? 'owner'
    : 'visitor';
  return permissions[role].has(action) ? job : undefined;
}
