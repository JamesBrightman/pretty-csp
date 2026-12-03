import { NextResponse, type NextRequest } from 'next/server';
import { generateNonce } from '@jamesbrightman/pretty-csp';
import { policy } from './policy';

export function proxy(request: NextRequest) {
  const nonce = generateNonce();
  const csp = policy.toHeader({ nonce });
  const headers = new Headers(request.headers);
  headers.set('x-nonce', nonce);
  // Next reads this request header when rendering its own scripts.
  headers.set('Content-Security-Policy', csp);
  const response = NextResponse.next({ request: { headers } });
  response.headers.set('Content-Security-Policy', csp);
  return response;
}
