import { prisma } from "../lib/prisma";

export type CreateClickEventInput = {
  id: string;
  productId: string;
  keyword?: string;
  referer?: string;
  userAgent?: string;
  ipHash?: string;
  sessionId?: string;
  targetUrl: string;
};

export class ClickEventRepository {
  async create(input: CreateClickEventInput): Promise<void> {
    await prisma.clickEvent.create({
      data: input,
    });
  }
}
