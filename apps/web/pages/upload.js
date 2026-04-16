import { useEffect } from 'react';
import { useRouter } from 'next/router';

// The standalone upload page has been replaced by the unified lab form.
export default function UploadRedirect() {
  const router = useRouter();
  useEffect(() => { router.replace('/lab'); }, [router]);
  return null;
}
