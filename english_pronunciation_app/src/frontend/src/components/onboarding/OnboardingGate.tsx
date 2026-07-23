"use client";

import React, { useEffect, useState } from "react";
import OnboardingTour from "./OnboardingTour";
import { hasCompletedOnboarding } from "@/lib/onboarding";

/**
 * OnboardingGate — client wrapper kiểm tra localStorage rồi render tour nếu cần.
 *
 * Kích hoạt khi:
 * 1. `isNewUser` prop = true (user tạo trong 5 phút, từ server session)
 * 2. HOẶC localStorage `linguaecho_show_onboarding` = "true" (vừa đăng ký email)
 * 3. HOẶC localStorage `linguaecho_onboarding_complete` chưa set (user mới)
 *
 * @module onboarding/OnboardingGate
 */
type OnboardingGateProps = {
  children: React.ReactNode;
  isNewUser?: boolean;
};

export default function OnboardingGate({ children, isNewUser = false }: OnboardingGateProps) {
  const [showTour, setShowTour] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    // Priority 1: Vừa đăng ký bằng email (flag từ LoginForm)
    const showFromRegister = localStorage.getItem("linguaecho_show_onboarding") === "true";
    if (showFromRegister) {
      localStorage.removeItem("linguaecho_show_onboarding");
      localStorage.removeItem("linguaecho_onboarding_complete");
      setShowTour(true);
      return;
    }
    // Priority 2: User mới từ Google (server flag, tạo trong 5 phút)
    if (isNewUser) {
      localStorage.removeItem("linguaecho_onboarding_complete");
      setShowTour(true);
      return;
    }
    // Priority 3: User chưa hoàn thành onboarding (localStorage)
    if (!hasCompletedOnboarding()) {
      setShowTour(true);
    }
  }, [isNewUser]);

  return (
    <>
      {children}
      {mounted && showTour && <OnboardingTour onComplete={() => setShowTour(false)} />}
    </>
  );
}
