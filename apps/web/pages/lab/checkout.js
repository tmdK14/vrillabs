import { useEffect } from 'react';
import { useRouter } from 'next/router';

// The waitlist/checkout flow has been removed.
// Biomarker testing is now free for all authenticated users.
// Any links to /lab/checkout redirect to the test page.
export default function CheckoutRedirect() {
  const router = useRouter();
  useEffect(() => { router.replace('/lab/test'); }, [router]);
  return null;
}
