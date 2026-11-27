import { useEffect, useState } from "react";
import { MotionConfig } from "motion/react";
import { ThemeProvider } from "@figma/astraui";
import { Studio } from "./components/Studio";
import { LoginView } from "./components/LoginView";
import { Landing } from "./landing/Landing";
import type { StartOptions } from "./landing/types";
import {
  AUTH_EXPIRED_EVENT,
  getStoredUser,
  isAuthenticated,
  logout,
  type AuthUser,
} from "./api/auth";

type Route =
  | { page: "home" }
  | ({ page: "studio"; key: number; from: "home" } & StartOptions);

export default function App() {
  const [route, setRoute] = useState<Route>({ page: "home" });
  const [user, setUser] = useState<AuthUser | null>(() =>
    isAuthenticated() ? getStoredUser() : null,
  );
  const [loginOpen, setLoginOpen] = useState(false);
  const [pendingStudio, setPendingStudio] = useState<StartOptions | null>(null);

  useEffect(() => {
    const onExpired = () => {
      setUser(null);
      setLoginOpen(true);
    };
    window.addEventListener(AUTH_EXPIRED_EVENT, onExpired);
    return () => window.removeEventListener(AUTH_EXPIRED_EVENT, onExpired);
  }, []);

  const go = (next: Route) => {
    setRoute(next);
    window.scrollTo({ top: 0 });
  };

  const requestStudio = (options?: StartOptions) => {
    if (user || isAuthenticated()) {
      go({ page: "studio", key: Date.now(), from: "home", ...options });
      return;
    }
    setPendingStudio(options ?? {});
    setLoginOpen(true);
  };

  const handleLoginSuccess = (next: AuthUser) => {
    setUser(next);
    setLoginOpen(false);
    const opts = pendingStudio ?? {};
    setPendingStudio(null);
    go({ page: "studio", key: Date.now(), from: "home", ...opts });
  };

  const handleLoginClose = () => {
    setLoginOpen(false);
    setPendingStudio(null);
  };

  const handleLogout = () => {
    logout();
    setUser(null);
    go({ page: "home" });
  };

  return (
    <ThemeProvider>
      <MotionConfig reducedMotion="user">
        {(route.page === "home" || !user) && (
          <Landing
            onStart={requestStudio}
            onOpenAnalysis={() => requestStudio({ view: "analysis" })}
          />
        )}

        {route.page === "studio" && user && (
          <Studio
            key={route.key}
            initialView={route.view}
            initialPrompt={route.prompt}
            initialUpload={route.upload}
            initialSessionId={route.sessionId}
            initialAnalysis={route.analysis}
            initialProgressions={route.progressions}
            initialAge={route.chronologicalAge}
            user={user}
            onHome={() => go({ page: "home" })}
            onLogout={handleLogout}
          />
        )}

        <LoginView
          open={loginOpen || (route.page === "studio" && !user)}
          onSuccess={handleLoginSuccess}
          onClose={() => {
            handleLoginClose();
            if (route.page === "studio" && !user) go({ page: "home" });
          }}
        />
      </MotionConfig>
    </ThemeProvider>
  );
}
