import { prisma } from "@/lib/db";
import {
  GovernmentLevelCode,
  inferDocumentGovernmentLevels,
  parseGovernmentLevels,
  serializeGovernmentLevels,
} from "@/lib/document-levels";

let ensurePromise: Promise<void> | null = null;

/**
 * Ensures the "order" and "governmentLevel" columns exist on the SQLite "DocumentItem" table
 * and initializes existing rows on first run.
 */
export async function ensureDocumentOrderColumn(): Promise<void> {
  if (!ensurePromise) {
    ensurePromise = (async () => {
      try {
        const columns = await prisma.$queryRawUnsafe<Array<{ name: string }>>(
          `PRAGMA table_info("DocumentItem");`
        );
        const hasOrder = columns.some((c) => c.name === "order");
        if (!hasOrder) {
          await prisma.$executeRawUnsafe(
            `ALTER TABLE "DocumentItem" ADD COLUMN "order" INTEGER NOT NULL DEFAULT 0;`
          );
          const rows = await prisma.$queryRawUnsafe<Array<{ id: string }>>(
            `SELECT "id" FROM "DocumentItem" ORDER BY "createdAt" DESC;`
          );
          for (let i = 0; i < rows.length; i++) {
            await prisma.$executeRawUnsafe(
              `UPDATE "DocumentItem" SET "order" = ? WHERE "id" = ?;`,
              i,
              rows[i].id
            );
          }
        }

        const hasGovLevel = columns.some((c) => c.name === "governmentLevel");
        if (!hasGovLevel) {
          await prisma.$executeRawUnsafe(
            `ALTER TABLE "DocumentItem" ADD COLUMN "governmentLevel" TEXT;`
          );
          const docRows = await prisma.$queryRawUnsafe<
            Array<{
              id: string;
              title: string | null;
              description: string | null;
              category: string | null;
            }>
          >(`SELECT "id", "title", "description", "category" FROM "DocumentItem";`);
          for (const row of docRows) {
            const inferred = inferDocumentGovernmentLevels(row);
            if (inferred.length > 0) {
              await prisma.$executeRawUnsafe(
                `UPDATE "DocumentItem" SET "governmentLevel" = ? WHERE "id" = ?;`,
                serializeGovernmentLevels(inferred),
                row.id
              );
            }
          }
        }
      } catch (err) {
        ensurePromise = null;
        throw err;
      }
    })();
  }
  return ensurePromise;
}

/**
 * Fetches a map of document ID -> display order from SQLite.
 */
export async function getDocumentOrderMap(): Promise<Map<string, number>> {
  const map = new Map<string, number>();
  try {
    await ensureDocumentOrderColumn();
    const rows = await prisma.$queryRawUnsafe<Array<{ id: string; order: number | bigint }>>(
      `SELECT "id", "order" FROM "DocumentItem";`
    );
    for (const row of rows) {
      map.set(row.id, Number(row.order ?? 0));
    }
  } catch (err) {
    console.warn("No se pudo leer el orden de documentos:", err);
  }
  return map;
}

/**
 * Fetches a map of document ID -> persisted governmentLevel string (or null) from SQLite.
 */
export async function getDocumentGovernmentLevelsMap(): Promise<Map<string, string | null>> {
  const map = new Map<string, string | null>();
  try {
    await ensureDocumentOrderColumn();
    const rows = await prisma.$queryRawUnsafe<
      Array<{ id: string; governmentLevel: string | null }>
    >(`SELECT "id", "governmentLevel" FROM "DocumentItem";`);
    for (const row of rows) {
      map.set(row.id, row.governmentLevel ?? null);
    }
  } catch (err) {
    console.warn("No se pudo leer el nivel de gobierno de documentos:", err);
  }
  return map;
}

/**
 * Persists the governmentLevel value for a specific document ID in SQLite.
 */
export async function setDocumentGovernmentLevels(
  id: string,
  levels: GovernmentLevelCode[] | string[] | string | null | undefined
): Promise<void> {
  await ensureDocumentOrderColumn();
  const parsed = parseGovernmentLevels(levels);
  const serialized = serializeGovernmentLevels(parsed);
  await prisma.$executeRawUnsafe(
    `UPDATE "DocumentItem" SET "governmentLevel" = ? WHERE "id" = ?;`,
    serialized,
    id
  );
}

/**
 * Sorts documents ascending by their persisted order, preserving input order on ties.
 */
export function sortDocumentsByOrder<T extends { id: string }>(
  docs: T[],
  orderMap: Map<string, number>
): T[] {
  if (orderMap.size === 0) return docs;
  return [...docs].sort((a, b) => {
    const orderA = orderMap.get(a.id) ?? Number.MAX_SAFE_INTEGER;
    const orderB = orderMap.get(b.id) ?? Number.MAX_SAFE_INTEGER;
    return orderA - orderB;
  });
}
