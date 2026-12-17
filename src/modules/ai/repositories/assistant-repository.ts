import { prisma } from "@/lib/db/prisma";

export async function findConversation(userId: string, conversationId: string) {
  const conversation = await prisma.aIConversation.findFirst({
    where: { id: conversationId, userId },
    include: {
      messages: {
        orderBy: { createdAt: "desc" },
        take: 10,
        select: { role: true, content: true },
      },
    },
  });
  return conversation
    ? { ...conversation, messages: conversation.messages.reverse() }
    : null;
}

export async function getRecentProgress(userId: string, since: Date) {
  const rows = await prisma.dailyProgress.findMany({
    where: { userId, date: { gte: since } },
    select: { date: true, questionsAnswered: true, minutesStudied: true, examsCompleted: true, averageScore: true },
    orderBy: { date: "asc" },
  });
  return rows;
}

export async function saveConversation(input: {
  userId: string;
  conversationId?: string;
  title: string;
  contextType: string;
  userContent: string;
  assistantContent: string;
  model: string;
}) {
  return prisma.$transaction(async (tx) => {
    const conversation = input.conversationId
      ? await tx.aIConversation.update({
          where: { id: input.conversationId, userId: input.userId },
          data: { updatedAt: new Date() },
        })
      : await tx.aIConversation.create({
          data: {
            userId: input.userId,
            title: input.title,
            contextType: input.contextType,
          },
        });
    await tx.aIMessage.createMany({
      data: [
        { conversationId: conversation.id, role: "USER", content: input.userContent },
        { conversationId: conversation.id, role: "ASSISTANT", content: input.assistantContent, model: input.model },
      ],
    });
    return { conversationId: conversation.id };
  });
}
