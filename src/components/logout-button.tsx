"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { authClient } from "@/lib/auth-client";

export function LogoutButton() {
  const router = useRouter();
  const [failed, setFailed] = useState(false);

  async function handleLogout() {
    setFailed(false);
    try {
      const { error } = await authClient.signOut();
      if (error) {
        setFailed(true);
        return;
      }
      router.replace("/login");
      router.refresh();
    } catch {
      setFailed(true);
    }
  }

  return (
    <>
      <button type="button" className="quiet small" onClick={handleLogout}>
        Log out
      </button>
      {failed && (
        <p role="alert" className="error">
          Could not log out. Try again.
        </p>
      )}
    </>
  );
}
