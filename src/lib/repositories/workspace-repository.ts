import { type Prisma, type Workspace } from "@prisma/client";

import { prisma } from "@/lib/db";

export type CreateWorkspaceInput = {
  ownerUserId: string;
  name: string;
  settingsJson?: Prisma.InputJsonValue;
};

export type WorkspaceWithConnections = Workspace & {
  integrationConnections: {
    id: string;
    provider: string;
    status: string;
    externalAccountId: string | null;
    createdAt: Date;
    updatedAt: Date;
  }[];
};

export type WorkspaceMemberSummary = {
  id: string;
  email: string;
  name: string | null;
  role: "OWNER" | "ADMIN" | "OPERATOR";
};

export async function createWorkspaceWithOwner(input: CreateWorkspaceInput): Promise<Workspace> {
  return prisma.$transaction(async (tx) => {
    const workspace = await tx.workspace.create({
      data: {
        name: input.name,
        ownerUserId: input.ownerUserId,
        settingsJson: input.settingsJson
      }
    });

    await tx.workspaceMembership.create({
      data: {
        workspaceId: workspace.id,
        userId: input.ownerUserId,
        role: "OWNER"
      }
    });

    return workspace;
  });
}

export async function listUserWorkspaces(userId: string): Promise<WorkspaceWithConnections[]> {
  const memberships = await prisma.workspaceMembership.findMany({
    where: {
      userId
    },
    include: {
      workspace: {
        include: {
          integrationConnections: {
            select: {
              id: true,
              provider: true,
              status: true,
              externalAccountId: true,
              createdAt: true,
              updatedAt: true
            },
            orderBy: {
              createdAt: "desc"
            }
          }
        }
      }
    },
    orderBy: {
      createdAt: "desc"
    }
  });

  return memberships.map((membership) => membership.workspace);
}

export async function userHasWorkspaceAccess(userId: string, workspaceId: string): Promise<boolean> {
  const membership = await prisma.workspaceMembership.findUnique({
    where: {
      workspaceId_userId: {
        workspaceId,
        userId
      }
    },
    select: {
      id: true
    }
  });

  return Boolean(membership);
}

export async function listWorkspaceMembers(
  workspaceId: string,
): Promise<WorkspaceMemberSummary[]> {
  const memberships = await prisma.workspaceMembership.findMany({
    where: {
      workspaceId,
    },
    include: {
      user: {
        select: {
          id: true,
          email: true,
          name: true,
          role: true,
        },
      },
    },
    orderBy: [
      {
        role: "asc",
      },
      {
        createdAt: "asc",
      },
    ],
  });

  return memberships.map((membership) => membership.user);
}
