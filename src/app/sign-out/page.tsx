"use client";

import { useRouter } from 'next/navigation';
import { auth } from "@/app/firebaseConfig";
import { useEffect } from 'react';

const SignOutPage = () => {
  const router = useRouter();

  useEffect(() => {
    const signOutUser = async () => {
      await auth.signOut();
      router.replace('/');
    };

    signOutUser();
  }, [router]);

  return (
    <p>Signing out...</p>
  );
};

export default SignOutPage;
