"use client";

import { useState, useTransition } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import {
  AlertTriangle,
  Bell,
  BellRing,
  CalendarClock,
  CheckCircle2,
  CreditCard,
  Info,
  LogOut,
  Settings,
  User,
} from "lucide-react";
import { markNotificationsReadAction } from "@/app/(student)/actions";
import { signOutAction } from "@/app/actions/sign-out-action";
import type { StudentNotification } from "@/modules/notifications";

function notificationIcon(type: StudentNotification["type"]) {
  if (type === "SUCCESS") return CheckCircle2;
  if (type === "WARNING") return AlertTriangle;
  if (type === "EXAM_REMINDER") return CalendarClock;
  if (type === "PAYMENT") return CreditCard;
  if (type === "SYSTEM") return BellRing;
  return Info;
}

export function StudentHeaderActions({
  name,
  email,
  avatarUrl,
  initials,
  initialNotifications,
  initialUnreadCount,
}: {
  name: string | null;
  email: string;
  avatarUrl: string | null;
  initials: string;
  initialNotifications: StudentNotification[];
  initialUnreadCount: number;
}) {
  const router = useRouter();
  const [markedAll, setMarkedAll] = useState(false);
  const [pending, startTransition] = useTransition();
  const unreadCount = markedAll ? 0 : initialUnreadCount;
  const notifications = initialNotifications.map((item) =>
    markedAll && !item.isRead ? { ...item, isRead: true } : item,
  );

  function markAllRead() {
    if (unreadCount === 0) return;
    setMarkedAll(true);
    startTransition(async () => {
      await markNotificationsReadAction();
      router.refresh();
    });
  }

  function handleSignOut() {
    startTransition(() => {
      void signOutAction();
    });
  }

  return (
    <div className="flex items-center gap-2">
      <DropdownMenu.Root>
        <DropdownMenu.Trigger asChild>
          <button
            type="button"
            aria-label={unreadCount > 0 ? `Notifications (${unreadCount} unread)` : "Notifications"}
            className="app-icon-button relative grid h-10 w-10 place-items-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-accent-ring)]"
          >
            <Bell className="h-[18px] w-[18px]" aria-hidden="true" />
            {unreadCount > 0 ? (
              <span
                className="absolute right-2 top-2 h-2.5 w-2.5 rounded-full bg-[var(--app-success)] ring-2 ring-[var(--app-surface)]"
                aria-hidden="true"
              />
            ) : null}
          </button>
        </DropdownMenu.Trigger>
        <DropdownMenu.Content
          align="end"
          sideOffset={10}
          collisionPadding={12}
          className="app-menu z-50 w-[min(21rem,calc(100vw-2rem))] rounded-2xl p-2 text-sm"
        >
          <div className="flex items-center justify-between gap-2 px-2.5 py-2">
            <div className="flex items-center gap-2">
              <p className="font-semibold app-text">Notifications</p>
              {unreadCount > 0 ? (
                <span className="rounded-full px-2 py-0.5 text-[11px] font-semibold app-pill-success">
                  {unreadCount} new
                </span>
              ) : null}
            </div>
            <button
              type="button"
              onClick={markAllRead}
              disabled={unreadCount === 0 || pending}
              className="text-xs font-semibold app-accent hover:underline disabled:cursor-default disabled:opacity-50"
            >
              Mark all read
            </button>
          </div>
          <div className="my-1 border-t border-[var(--app-border)]" />
          {notifications.length === 0 ? (
            <div className="px-2.5 py-6 text-center">
              <Bell className="mx-auto h-5 w-5 app-muted" aria-hidden="true" />
              <p className="mt-2 font-medium app-text">You&apos;re all caught up</p>
              <p className="mt-1 text-xs app-muted">
                Exam reminders and platform updates will appear here.
              </p>
            </div>
          ) : (
            <ul className="max-h-80 space-y-1 overflow-y-auto" aria-label="Recent notifications">
              {notifications.map((notification) => {
                const Icon = notificationIcon(notification.type);
                return (
                  <li key={notification.id}>
                    <div className="flex gap-3 rounded-xl px-2.5 py-2.5 hover:bg-[var(--app-surface-2)]">
                      <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-full app-accent-soft">
                        <Icon className="h-4 w-4" aria-hidden="true" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-2">
                          <p className="font-medium app-text">{notification.title}</p>
                          {!notification.isRead ? (
                            <span
                              className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-[var(--app-success)]"
                              aria-label="Unread"
                            />
                          ) : null}
                        </div>
                        <p className="mt-0.5 line-clamp-2 text-xs app-text-secondary">
                          {notification.body}
                        </p>
                        <p className="mt-1 text-[11px] app-muted">
                          {new Date(notification.createdAt).toLocaleDateString(undefined, {
                            month: "short",
                            day: "numeric",
                          })}
                        </p>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </DropdownMenu.Content>
      </DropdownMenu.Root>

      <DropdownMenu.Root>
        <DropdownMenu.Trigger asChild>
          <button
            type="button"
            aria-label="Open account menu"
            className="group relative h-10 w-10 overflow-hidden rounded-full bg-gradient-to-br from-[#5ea0ff] to-[#2b6fe6] text-sm font-bold text-white ring-2 ring-[var(--app-border)] transition hover:ring-[var(--app-accent-border)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-accent-ring)]"
          >
            {avatarUrl ? (
              <Image
                src={avatarUrl}
                alt=""
                width={40}
                height={40}
                unoptimized
                className="h-full w-full object-cover"
              />
            ) : (
              <span aria-hidden="true">{initials}</span>
            )}
          </button>
        </DropdownMenu.Trigger>
        <DropdownMenu.Content
          align="end"
          sideOffset={10}
          collisionPadding={12}
          className="app-menu z-50 w-60 rounded-2xl p-1.5 text-sm"
        >
          <div className="px-2.5 py-2">
            <p className="truncate font-semibold app-text">{name ?? "Student"}</p>
            <p className="truncate text-xs app-muted">{email}</p>
          </div>
          <div className="my-1 border-t border-[var(--app-border)]" />
          <DropdownMenu.Item asChild>
            <Link
              href="/profile"
              className="flex cursor-pointer items-center gap-2.5 rounded-xl px-2.5 py-2 text-sm app-text outline-none transition-colors hover:bg-[var(--app-surface-3)] focus:bg-[var(--app-surface-3)]"
            >
              <User className="h-4 w-4 app-muted" aria-hidden="true" />
              Profile
            </Link>
          </DropdownMenu.Item>
          <DropdownMenu.Item asChild>
            <Link
              href="/settings"
              className="flex cursor-pointer items-center gap-2.5 rounded-xl px-2.5 py-2 text-sm app-text outline-none transition-colors hover:bg-[var(--app-surface-3)] focus:bg-[var(--app-surface-3)]"
            >
              <Settings className="h-4 w-4 app-muted" aria-hidden="true" />
              Settings
            </Link>
          </DropdownMenu.Item>
          <div className="my-1 border-t border-[var(--app-border)]" />
          <DropdownMenu.Item
            onSelect={(event) => {
              event.preventDefault();
              handleSignOut();
            }}
            className="flex cursor-pointer items-center gap-2.5 rounded-xl px-2.5 py-2 text-sm text-rose-500 outline-none transition-colors hover:bg-rose-500/10 focus:bg-rose-500/10"
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
            {pending ? "Signing out..." : "Sign out"}
          </DropdownMenu.Item>
        </DropdownMenu.Content>
      </DropdownMenu.Root>
    </div>
  );
}
