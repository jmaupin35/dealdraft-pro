import { Link, useNavigate } from "@tanstack/react-router";
import { useAuth } from "@/hooks/use-auth";
import { UsageBadge } from "@/components/usage-badge";
import { Button } from "@/components/ui/button";
import { GenerateCta } from "@/components/generate-cta";

export function SiteNav() {
  const { user, supabase } = useAuth();
  const navigate = useNavigate();

  const handleLogout = async () => {
    if (!supabase) return;
    await supabase.auth.signOut();
    navigate({ to: "/" });
  };

  return (
    <nav className="no-print sticky top-0 z-40 w-full border-b border-border/60 bg-background/85 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
        <Link to="/" className="flex items-center gap-2 text-lg font-bold tracking-tight">
          <span className="text-xl" aria-hidden>
            ✍️
          </span>
          <span>Deal Draft</span>
        </Link>
        <div className="flex min-w-0 items-center gap-2 sm:gap-4">
          {user ? (
            <>
              <UsageBadge compact />
              <Link
                to="/pricing"
                className="hidden shrink-0 text-sm font-medium text-muted-foreground hover:text-foreground sm:inline"
              >
                Pricing
              </Link>
              <Link
                to="/dashboard"
                className="hidden text-sm font-medium text-muted-foreground hover:text-foreground sm:inline"
              >
                Dashboard
              </Link>
              <Link
                to="/settings"
                className="hidden text-sm font-medium text-muted-foreground hover:text-foreground sm:inline"
              >
                Settings
              </Link>
              <Button variant="ghost" size="sm" onClick={handleLogout} data-testid="logout-button">
                Log out
              </Button>
              <Button asChild size="sm">
                <Link to="/generate">New Document</Link>
              </Button>
            </>
          ) : (
            <>
              <Link
                to="/pricing"
                className="hidden shrink-0 text-sm font-medium text-muted-foreground hover:text-foreground sm:inline"
              >
                Pricing
              </Link>
              <Link
                to="/login"
                className="text-sm font-medium text-muted-foreground hover:text-foreground"
              >
                Login
              </Link>
              <GenerateCta size="sm">Get Started Free</GenerateCta>
            </>
          )}
        </div>
      </div>
    </nav>
  );
}
