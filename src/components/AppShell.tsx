"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BookOpen,
  Compass,
  MessageSquare,
  ShieldCheck,
  User,
  Users,
} from "lucide-react";
import { ConnectorLogo } from "@/components/ConnectorLogo";
import { Avatar } from "@/components/Avatar";
import { SignOutButton } from "@/components/SignOutButton";
import { InstallBanner } from "@/components/pwa/InstallBanner";
import { SessionKeepAlive } from "@/components/SessionKeepAlive";
import type { Profile } from "@/types/database";

interface AppShellProps {
  profile: Profile;
  unreadCount?: number;
  children: React.ReactNode;
}

const PRIMARY_NAV = [
  { href: "/chats", label: "Chats", icon: MessageSquare },
  { href: "/people", label: "People", icon: Users },
  { href: "/materials", label: "Materials", icon: BookOpen },
  { href: "/profile", label: "Profile", icon: User },
] as const;

export function AppShell({
  profile,
  unreadCount = 0,
  children,
}: AppShellProps) {
  const pathname = usePathname();

  const isActive = (href: string) =>
    pathname === href || pathname.startsWith(`${href}/`);

  return (
    <div className="min-h-screen bg-[#FBFCF7] text-[#1F2421] flex">
      <SessionKeepAlive />
      {/* Desktop Left Sidebar */}
      <aside className="hidden md:flex md:w-64 md:flex-col md:fixed md:inset-y-0 border-r border-[#E3EBDD] bg-[#F2F8F0]">
        <div className="flex items-center gap-2.5 px-5 py-5 border-b border-[#E3EBDD]">
          <ConnectorLogo size={32} />
          <div className="min-w-0">
            <Link
              href="/chats"
              className="font-serif text-lg font-semibold tracking-tight text-[#1F2421] block leading-tight"
            >
              Connector
            </Link>
            <p className="text-[11px] text-[#5C645E]">Campus study circle</p>
          </div>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1">
          {PRIMARY_NAV.map((item) => {
            const Icon = item.icon;
            const active = isActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                prefetch={false}
                className={`flex items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors ${
                  active
                    ? "bg-[#DDF3E3] text-[#285C3D]"
                    : "text-[#1F2421] hover:bg-[#E8F1E6]"
                }`}
              >
                <span className="flex items-center gap-3">
                  <Icon className="h-4 w-4" />
                  {item.label}
                </span>
                {item.href === "/chats" && unreadCount > 0 && (
                  <span
                    className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                      active
                        ? "bg-[#C5E8CC] text-[#285C3D]"
                        : "bg-[#F9DDD2] text-[#914B37]"
                    }`}
                  >
                    {unreadCount}
                  </span>
                )}
              </Link>
            );
          })}

          <Link
            href="/domains"
            prefetch={false}
            className={`flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors ${
              isActive("/domains")
                ? "bg-[#DDF3E3] text-[#285C3D]"
                : "text-[#1F2421] hover:bg-[#E8F1E6]"
            }`}
          >
            <Compass className="h-4 w-4" />
            Domains
          </Link>

          {profile.role === "admin" && (
            <Link
              href="/admin"
              prefetch={false}
              className={`flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors ${
                isActive("/admin")
                  ? "bg-[#DDF3E3] text-[#285C3D]"
                  : "text-[#1F2421] hover:bg-[#E8F1E6]"
              }`}
            >
              <ShieldCheck className="h-4 w-4" />
              Admin
            </Link>
          )}
        </nav>

        <div className="border-t border-[#E3EBDD] p-4 space-y-3">
          <InstallBanner compact />
          <Link
            href="/profile"
            className="flex items-center gap-3 rounded-xl p-1.5 hover:bg-[#E8F1E6] transition-colors"
          >
            <Avatar
              name={profile.full_name || "Student"}
              src={profile.avatar_url}
              size="sm"
            />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium text-[#1F2421]">
                {profile.full_name || "Student"}
              </p>
              <p className="truncate text-xs text-[#5C645E]">
                {profile.branch || "Engineering"}{" "}
                {profile.role === "admin" ? "· Admin" : ""}
              </p>
            </div>
          </Link>
          <SignOutButton className="w-full justify-center" />
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 md:pl-64 flex flex-col min-h-screen">
        {/* Mobile Top Bar */}
        <header className="md:hidden sticky top-0 z-30 border-b border-[#E3EBDD] bg-[#FBFCF7] px-4 py-3 pt-[max(0.75rem,env(safe-area-inset-top))] flex items-center justify-between">
          <Link href="/chats" className="flex items-center gap-2">
            <ConnectorLogo size={28} />
            <span className="font-serif text-lg font-semibold">Connector</span>
          </Link>
          <div className="flex items-center gap-2">
            <Link
              href="/domains"
              className={`rounded-lg px-2.5 py-1.5 text-xs font-medium border ${
                isActive("/domains")
                  ? "border-[#B5DDBE] bg-[#DDF3E3] text-[#285C3D]"
                  : "border-[#E3EBDD] bg-white text-[#1F2421]"
              }`}
            >
              Domains
            </Link>
            {profile.role === "admin" && (
              <Link
                href="/admin"
                className={`rounded-lg px-2.5 py-1.5 text-xs font-medium border ${
                  isActive("/admin")
                    ? "border-[#B5DDBE] bg-[#DDF3E3] text-[#285C3D]"
                    : "border-[#E3EBDD] bg-white text-[#1F2421]"
                }`}
              >
                Admin
              </Link>
            )}
          </div>
        </header>

        <main className={`flex-1 w-full mx-auto pb-24 md:pb-8 ${isActive("/chats") ? "max-w-none px-3 sm:px-4 py-3" : "max-w-6xl px-4 sm:px-6 lg:px-8 py-6"}`}>
          <div className="md:hidden mb-4">
            <InstallBanner />
          </div>
          {children}
        </main>
      </div>

      {/* Mobile Bottom Tab Bar */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed inset-x-0 bottom-0 z-30 border-t border-[#E3EBDD] bg-[#FBFCF7] pb-[env(safe-area-inset-bottom)]"
      >
        <div className="grid grid-cols-4">
          {PRIMARY_NAV.map((item) => {
            const Icon = item.icon;
            const active = isActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                prefetch={false}
                className={`relative flex min-h-[56px] flex-col items-center justify-center gap-1 py-2 text-[11px] font-medium transition-colors ${
                  active ? "text-[#477D5A]" : "text-[#5C645E]"
                }`}
              >
                <span className="relative">
                  <Icon className="h-5 w-5" />
                  {item.href === "/chats" && unreadCount > 0 && (
                    <span className="absolute -right-2 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#F9DDD2] px-1 text-[9px] font-bold text-[#914B37]">
                      {unreadCount > 9 ? "9+" : unreadCount}
                    </span>
                  )}
                </span>
                <span>{item.label}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}

