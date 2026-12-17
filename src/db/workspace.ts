import { and, eq } from 'drizzle-orm';
import { db, isSqlConfigured } from './index.ts';
import { memoryWorkspaceDb } from './memoryStore.ts';
import { accountingDatasets, companyProfiles } from './schema.ts';

export const ALLOWED_DATASET_KEYS = [
  'financialYears',
  'accounts',
  'bankBranches',
  'customers',
  'vendors',
  'employees',
  'vouchers',
  'salesInvoices',
  'purchaseInvoices',
  'pettyCashRecords',
  'moneyReceipts',
  'bankReconciliation',
] as const;

export type DatasetKey = (typeof ALLOWED_DATASET_KEYS)[number];

const DATASET_KEY_SET = new Set<string>(ALLOWED_DATASET_KEYS);

export function isDatasetKey(key: string): key is DatasetKey {
  return DATASET_KEY_SET.has(key);
}

function getRecordCount(payload: unknown): number {
  if (Array.isArray(payload)) return payload.length;
  if (payload && typeof payload === 'object') return Object.keys(payload).length;
  return 0;
}

export interface WorkspacePayload {
  company: Record<string, unknown> | null;
  datasets: Partial<Record<DatasetKey, unknown>>;
  isInitialized: boolean;
}

export async function getWorkspaceData(
  organizationId: number,
  fallbackUserId?: number
): Promise<WorkspacePayload> {
  if (!isSqlConfigured) return memoryWorkspaceDb.getWorkspaceData(organizationId);
  try {
    let [companyRow] = await db
      .select({
        id: companyProfiles.id,
        profileData: companyProfiles.profileData,
      })
      .from(companyProfiles)
      .where(eq(companyProfiles.organizationId, organizationId))
      .limit(1);

    if (!companyRow && fallbackUserId) {
      const [legacyCompany] = await db
        .select({
          id: companyProfiles.id,
          profileData: companyProfiles.profileData,
        })
        .from(companyProfiles)
        .where(eq(companyProfiles.userId, fallbackUserId))
        .limit(1);
      if (legacyCompany) {
        await db
          .update(companyProfiles)
          .set({ organizationId })
          .where(eq(companyProfiles.id, legacyCompany.id));
        companyRow = legacyCompany;
      }
    }

    let datasetRows = await db
      .select({
        id: accountingDatasets.id,
        datasetKey: accountingDatasets.datasetKey,
        payload: accountingDatasets.payload,
      })
      .from(accountingDatasets)
      .where(eq(accountingDatasets.organizationId, organizationId));

    if (datasetRows.length === 0 && fallbackUserId) {
      const legacyDatasets = await db
        .select({
          id: accountingDatasets.id,
          datasetKey: accountingDatasets.datasetKey,
          payload: accountingDatasets.payload,
        })
        .from(accountingDatasets)
        .where(eq(accountingDatasets.userId, fallbackUserId));
      if (legacyDatasets.length > 0) {
        await db
          .update(accountingDatasets)
          .set({ organizationId })
          .where(eq(accountingDatasets.userId, fallbackUserId));
        datasetRows = legacyDatasets;
      }
    }

    const datasets: Partial<Record<DatasetKey, unknown>> = {};
    for (const row of datasetRows) {
      if (isDatasetKey(row.datasetKey)) {
        datasets[row.datasetKey] = row.payload;
      }
    }

    const company = companyRow?.profileData ?? null;
    const isInitialized = Boolean(company) || Object.keys(datasets).length > 0;

    return {
      company,
      datasets,
      isInitialized,
    };
  } catch (error) {
    console.error('[DB getWorkspaceData failed]:', error);
    throw new Error('Unable to load accounting workspace from database.', { cause: error });
  }
}

export async function saveCompanyProfile(
  organizationId: number,
  actorUserId: number,
  profileData: Record<string, unknown>
): Promise<void> {
  if (!isSqlConfigured) {
    return memoryWorkspaceDb.saveCompanyProfile(organizationId, actorUserId, profileData);
  }
  try {
    const companyName =
      typeof profileData.companyName === 'string' && profileData.companyName.trim()
        ? profileData.companyName.trim()
        : 'Untitled Company';
    const legalName =
      typeof profileData.legalName === 'string' ? profileData.legalName : null;
    const binNumber =
      typeof profileData.binNumber === 'string' ? profileData.binNumber : null;
    const tinNumber =
      typeof profileData.tinNumber === 'string' ? profileData.tinNumber : null;
    const currency =
      typeof profileData.currency === 'string' && profileData.currency.trim()
        ? profileData.currency.trim()
        : 'BDT';

    const [existing] = await db
      .select({ id: companyProfiles.id })
      .from(companyProfiles)
      .where(eq(companyProfiles.organizationId, organizationId))
      .limit(1);

    if (existing) {
      await db
        .update(companyProfiles)
        .set({
          companyName,
          legalName,
          binNumber,
          tinNumber,
          currency,
          profileData,
          updatedAt: new Date(),
        })
        .where(eq(companyProfiles.id, existing.id));
    } else {
      await db
        .insert(companyProfiles)
        .values({
          userId: actorUserId,
          organizationId,
          companyName,
          legalName,
          binNumber,
          tinNumber,
          currency,
          profileData,
          updatedAt: new Date(),
        })
        .onConflictDoUpdate({
          target: companyProfiles.userId,
          set: {
            organizationId,
            companyName,
            legalName,
            binNumber,
            tinNumber,
            currency,
            profileData,
            updatedAt: new Date(),
          },
        });
    }
  } catch (error) {
    console.error('[DB saveCompanyProfile failed]:', error);
    throw new Error('Unable to save company profile.', { cause: error });
  }
}

export async function saveDataset(
  organizationId: number,
  actorUserId: number,
  datasetKey: DatasetKey,
  payload: unknown
): Promise<void> {
  if (!isSqlConfigured) {
    return memoryWorkspaceDb.saveDataset(organizationId, actorUserId, datasetKey, payload);
  }
  try {
    const recordCount = getRecordCount(payload);

    const [existing] = await db
      .select({ id: accountingDatasets.id })
      .from(accountingDatasets)
      .where(
        and(
          eq(accountingDatasets.organizationId, organizationId),
          eq(accountingDatasets.datasetKey, datasetKey)
        )
      )
      .limit(1);

    if (existing) {
      await db
        .update(accountingDatasets)
        .set({
          payload,
          recordCount,
          updatedAt: new Date(),
        })
        .where(eq(accountingDatasets.id, existing.id));
    } else {
      await db
        .insert(accountingDatasets)
        .values({
          userId: actorUserId,
          organizationId,
          datasetKey,
          payload,
          recordCount,
          updatedAt: new Date(),
        })
        .onConflictDoUpdate({
          target: [accountingDatasets.userId, accountingDatasets.datasetKey],
          set: {
            organizationId,
            payload,
            recordCount,
            updatedAt: new Date(),
          },
        });
    }
  } catch (error) {
    console.error(`[DB saveDataset:${datasetKey} failed]:`, error);
    throw new Error(`Unable to save ${datasetKey} dataset.`, { cause: error });
  }
}

export async function saveAllWorkspace(
  organizationId: number,
  actorUserId: number,
  data: {
    company?: Record<string, unknown>;
    datasets?: Partial<Record<DatasetKey, unknown>>;
  }
): Promise<void> {
  if (!isSqlConfigured) {
    return memoryWorkspaceDb.saveAllWorkspace(organizationId, actorUserId, data);
  }
  try {
    await db.transaction(async (tx) => {
      if (data.company) {
        const profileData = data.company;
        const companyName =
          typeof profileData.companyName === 'string' && profileData.companyName.trim()
            ? profileData.companyName.trim()
            : 'Untitled Company';
        const legalName =
          typeof profileData.legalName === 'string' ? profileData.legalName : null;
        const binNumber =
          typeof profileData.binNumber === 'string' ? profileData.binNumber : null;
        const tinNumber =
          typeof profileData.tinNumber === 'string' ? profileData.tinNumber : null;
        const currency =
          typeof profileData.currency === 'string' && profileData.currency.trim()
            ? profileData.currency.trim()
            : 'BDT';

        const [existingCompany] = await tx
          .select({ id: companyProfiles.id })
          .from(companyProfiles)
          .where(eq(companyProfiles.organizationId, organizationId))
          .limit(1);

        if (existingCompany) {
          await tx
            .update(companyProfiles)
            .set({
              companyName,
              legalName,
              binNumber,
              tinNumber,
              currency,
              profileData,
              updatedAt: new Date(),
            })
            .where(eq(companyProfiles.id, existingCompany.id));
        } else {
          await tx
            .insert(companyProfiles)
            .values({
              userId: actorUserId,
              organizationId,
              companyName,
              legalName,
              binNumber,
              tinNumber,
              currency,
              profileData,
              updatedAt: new Date(),
            })
            .onConflictDoUpdate({
              target: companyProfiles.userId,
              set: {
                organizationId,
                companyName,
                legalName,
                binNumber,
                tinNumber,
                currency,
                profileData,
                updatedAt: new Date(),
              },
            });
        }
      }

      if (data.datasets) {
        for (const [key, payload] of Object.entries(data.datasets)) {
          if (!isDatasetKey(key) || payload === undefined) continue;
          const recordCount = getRecordCount(payload);

          const [existingDataset] = await tx
            .select({ id: accountingDatasets.id })
            .from(accountingDatasets)
            .where(
              and(
                eq(accountingDatasets.organizationId, organizationId),
                eq(accountingDatasets.datasetKey, key)
              )
            )
            .limit(1);

          if (existingDataset) {
            await tx
              .update(accountingDatasets)
              .set({
                payload,
                recordCount,
                updatedAt: new Date(),
              })
              .where(eq(accountingDatasets.id, existingDataset.id));
          } else {
            await tx
              .insert(accountingDatasets)
              .values({
                userId: actorUserId,
                organizationId,
                datasetKey: key,
                payload,
                recordCount,
                updatedAt: new Date(),
              })
              .onConflictDoUpdate({
                target: [accountingDatasets.userId, accountingDatasets.datasetKey],
                set: {
                  organizationId,
                  payload,
                  recordCount,
                  updatedAt: new Date(),
                },
              });
          }
        }
      }
    });
  } catch (error) {
    console.error('[DB saveAllWorkspace failed]:', error);
    throw new Error('Unable to save workspace snapshot to database.', { cause: error });
  }
}

export async function deleteDataset(organizationId: number, datasetKey: DatasetKey): Promise<void> {
  if (!isSqlConfigured) return memoryWorkspaceDb.deleteDataset(organizationId, datasetKey);
  try {
    await db
      .delete(accountingDatasets)
      .where(
        and(
          eq(accountingDatasets.organizationId, organizationId),
          eq(accountingDatasets.datasetKey, datasetKey)
        )
      );
  } catch (error) {
    console.error(`[DB deleteDataset:${datasetKey} failed]:`, error);
    throw new Error(`Unable to remove ${datasetKey} dataset.`, { cause: error });
  }
}
