import type { NotificationType } from "@/generated/prisma/client";
import * as repository from "../repositories/notification-repository";

export interface StudentNotification {
  id: string;
  type: NotificationType;
  title: string;
  body: string;
  isRead: boolean;
  createdAt: string;
}

export interface StudentNotificationFeed {
  items: StudentNotification[];
  unreadCount: number;
}

/** User-scoped notification feed. Never returns another student's notifications. */
export async function listUserNotifications(userId: string, limit = 10): Promise<StudentNotificationFeed> {
  const { items, unreadCount } = await repository.listNotificationsForUser(userId, limit);
  return {
    items: items.map((item) => ({
      id: item.id,
      type: item.type,
      title: item.title,
      body: item.body,
      isRead: item.isRead,
      createdAt: item.createdAt.toISOString(),
    })),
    unreadCount,
  };
}

/** Marks only the authenticated user's notifications as read. */
export async function markAllUserNotificationsRead(userId: string) {
  const result = await repository.markAllNotificationsRead(userId);
  return { updated: result.count };
}
