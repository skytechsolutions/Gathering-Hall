import { prisma } from "../config/prisma.js";
import { AuthPayload } from "../types/user.types.js";
import { getEffectiveOwnerId } from "../utils/permissions.js";

export class ActivityService {
  async listRecent(user: AuthPayload) {
    const ownerId = getEffectiveOwnerId(user);
    const ownerUsers = await prisma.user.findMany({
      where: { OR: [{ id: ownerId }, { ownerId }] },
      select: { id: true },
    });

    const activities = await prisma.auditLog.findMany({
      where: { userId: { in: ownerUsers.map((ownerUser) => ownerUser.id) } },
      include: { user: { select: { id: true, name: true } } },
      orderBy: { createdAt: "desc" },
      take: 100,
    });

    return { activities };
  }
}

export const activityService = new ActivityService();
