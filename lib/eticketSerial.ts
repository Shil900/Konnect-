import { prisma } from "@/lib/prisma";

// Auto-generates the next "WT-000123"-style serial, standing in for the
// pre-printed sequential number on the paper ticket book's cover. Retries
// on a rare collision (e.g. a deleted ticket freeing up a number that
// count-based numbering would otherwise reissue).
export async function nextETicketSerial(): Promise<string> {
  for (let attempt = 0; attempt < 5; attempt++) {
    const count = await prisma.eTicket.count();
    const candidate = `WT-${String(count + 1 + attempt).padStart(6, "0")}`;
    const clash = await prisma.eTicket.findUnique({ where: { serialNo: candidate } });
    if (!clash) return candidate;
  }
  return `WT-${Date.now().toString(36).toUpperCase()}`;
}
