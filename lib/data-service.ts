import { prisma } from "@/lib/db";
import {
  getDocumentGovernmentLevelsMap,
  getDocumentOrderMap,
  sortDocumentsByOrder,
} from "@/lib/document-order";
import { resolveDocumentGovernmentLevels } from "@/lib/document-levels";
import {
  pillars as defaultPillars,
  milestones as defaultMilestones,
  departmentsData as defaultDepartments,
  documentsList as defaultDocuments,
  conceptStepsList as defaultConceptSteps,
  mediaItemsList as defaultMediaItems,
  defaultMonitorConfig,
  defaultMonitorMetrics,
  Pillar,
  Milestone,
  DepartmentData,
  DocumentItem,
  ConceptStep,
  MediaItem,
  MonitorConfig,
  MonitorMetric,
} from "@/lib/agenda-data";

import { commitmentsData, CommitmentItem, commitmentLevels as defaultCommitmentLevels, CommitmentLevel } from "@/lib/commitments-data";
import { DEFAULT_BOARD_COMMITMENTS, BoardCommitmentItem } from "@/lib/board-commitments-data";
import { getPageSections } from "@/lib/sections-service";
import { DEFAULT_PAGE_SECTIONS, PageSectionItem } from "@/lib/sections-config";
import { DocumentCategory, DEFAULT_DOCUMENT_CATEGORIES } from "@/components/DocumentHub";

export interface SiteConfigData {
  heroTitle: string;
  heroSubtitle: string;
  heroCtaText: string;
  heroCtaLink: string;
  badgeText: string;
  acuerdoDateText: string;
}

export async function getLandingData() {
  try {
    const [
      dbPillars,
      dbMilestones,
      dbDepartments,
      dbDocuments,
      dbConcepts,
      dbMediaItems,
      dbConfig,
      dbMonitorConfig,
      dbMonitorMetrics,
      dbCommitments,
      dbCommitmentLevels,
      dbDocCategories,
      dbBoardCommitments,
    ] = await Promise.all([
      prisma.pillar.findMany({ orderBy: { order: "asc" } }),
      prisma.milestone.findMany({ orderBy: { order: "asc" } }),
      prisma.departmentData.findMany(),
      prisma.documentItem.findMany({ orderBy: { createdAt: "desc" } }),
      prisma.conceptStep.findMany({ orderBy: { num: "asc" } }),
      prisma.mediaItem.findMany({ orderBy: { order: "asc" } }),
      prisma.siteConfig.findUnique({ where: { id: "global" } }),
      prisma.monitorConfig.findUnique({ where: { id: "global" } }),
      prisma.monitorMetric.findMany({ orderBy: { order: "asc" } }),
      prisma.levelCommitment.findMany({ orderBy: { order: "asc" } }),
      prisma.commitmentLevel.findMany({ orderBy: { order: "asc" } }),
      (async () => {
        try {
          if ((prisma as any).docCategory) {
            return await (prisma as any).docCategory.findMany({ orderBy: { order: "asc" } });
          }
          return await prisma.$queryRawUnsafe<any[]>(
            `SELECT "id", "label", "order", "isSystem" FROM "DocCategory" ORDER BY "order" ASC;`
          );
        } catch {
          return [];
        }
      })(),
      (async () => {
        try {
          if ((prisma as any).boardCommitment) {
            return await (prisma as any).boardCommitment.findMany({
              where: { active: true },
              orderBy: [{ order: "asc" }, { id: "asc" }],
            });
          }
          return [];
        } catch {
          return [];
        }
      })(),
    ]);

    const mappedPillars: Pillar[] = dbPillars.length > 0
      ? dbPillars.map((p: any) => ({
          id: p.id,
          title: p.title,
          category: p.category as any,
          iconName: p.iconName,
          summary: p.summary,
          actions: JSON.parse(p.actions || "[]"),
        }))
      : defaultPillars;

    const mappedMilestones: Milestone[] = dbMilestones.length > 0
      ? dbMilestones.map((m: any) => ({
          id: m.id,
          title: m.title,
          date: m.dateText,
          status: m.status as any,
          detail: m.detail,
          image: m.image || undefined,
          order: m.order,
          summary: m.summary || undefined,
          documents: m.documents ? JSON.parse(m.documents) : undefined,
          participants: m.participants ? JSON.parse(m.participants) : undefined,
        }))
      : defaultMilestones;

    const mappedDepartments: DepartmentData[] = dbDepartments.length > 0
      ? dbDepartments.map((d: any) => ({
          id: d.id,
          name: d.name,
          capital: d.capital,
          governor: d.governor,
          adhered: d.adhered,
          adhesionDate: d.adhesionDate,
          currentFiscalRatio: d.currentFiscalRatio,
          target5050Impact: d.target5050Impact,
          keyProjects: JSON.parse(d.keyProjects || "[]"),
          mesasCount: d.mesasCount,
          regionalNotes: d.regionalNotes,
          pathD: d.pathD,
        }))
      : defaultDepartments;

    const [docOrderMap, docGovMap] = await Promise.all([
      getDocumentOrderMap(),
      getDocumentGovernmentLevelsMap(),
    ]);
    const sortedDbDocuments = sortDocumentsByOrder(dbDocuments, docOrderMap);

    const mappedDocuments: DocumentItem[] = sortedDbDocuments.length > 0
      ? sortedDbDocuments.map((doc: any) => ({
          id: doc.id,
          title: doc.title,
          category: doc.category as any,
          governmentLevels: resolveDocumentGovernmentLevels(doc, docGovMap.get(doc.id)),
          department: doc.department || undefined,
          date: doc.date,
          fileUrl: doc.fileUrl || undefined,
          fileSize: doc.fileSize,
          description: doc.description,
          downloadsCount: doc.downloadsCount,
          featured: doc.featured,
          order: docOrderMap.get(doc.id) ?? 0,
          indexStatus: doc.indexStatus || "PENDING",
          pageCount: doc.pageCount || 0,
          indexError: doc.indexError || null,
        }))
      : defaultDocuments;

    const mappedConcepts: ConceptStep[] = dbConcepts.length > 0
      ? dbConcepts.map((c: any) => ({
          id: c.id,
          num: c.num,
          title: c.title,
          desc: c.desc,
          tag: c.tag,
          items: JSON.parse(c.items || "[]"),
        }))
      : defaultConceptSteps;

    const mappedMediaItems: MediaItem[] = dbMediaItems.length > 0
      ? dbMediaItems.map((m: any) => ({
          id: m.id,
          title: m.title,
          type: m.type as any,
          category: m.category || undefined,
          mediaUrl: m.mediaUrl || undefined,
          embedUrl: m.embedUrl || undefined,
          url: m.url || undefined,
          platform: m.platform || undefined,
          coverUrl: m.coverUrl || undefined,
          duration: m.duration || undefined,
          date: m.date || undefined,
          description: m.description || undefined,
          order: m.order,
        }))
      : defaultMediaItems;

    const siteConfig: SiteConfigData = dbConfig
      ? {
          heroTitle: dbConfig.heroTitle,
          heroSubtitle: dbConfig.heroSubtitle,
          heroCtaText: dbConfig.heroCtaText,
          heroCtaLink: dbConfig.heroCtaLink,
          badgeText: dbConfig.badgeText,
          acuerdoDateText: dbConfig.acuerdoDateText,
        }
      : {
          heroTitle: "Hacia una distribución justa 50/50",
          heroSubtitle: "Transformando la descentralización tributaria en Bolivia mediante el Acuerdo N° 001/2026 de Sucre.",
          heroCtaText: "Explorar la Agenda",
          heroCtaLink: "#pilares",
          badgeText: "Acuerdo N° 001/2026 de Sucre",
          acuerdoDateText: "5 de Agosto de 2026",
        };

    const monitorConfig: MonitorConfig = dbMonitorConfig
      ? {
          sectionBadge: dbMonitorConfig.sectionBadge,
          sectionTitle: dbMonitorConfig.sectionTitle,
          sectionSubtitle: dbMonitorConfig.sectionSubtitle,
          showCountdown: dbMonitorConfig.showCountdown,
          countdownBadge: dbMonitorConfig.countdownBadge,
          countdownTitle: dbMonitorConfig.countdownTitle,
          countdownDescription: dbMonitorConfig.countdownDescription,
          countdownResponsible: dbMonitorConfig.countdownResponsible || "MEFP + 9 GAD",
          countdownTargetDate: dbMonitorConfig.countdownTargetDate,
        }
      : defaultMonitorConfig;

    const monitorMetrics: MonitorMetric[] = dbMonitorMetrics.length > 0
      ? dbMonitorMetrics.map((m: any) => ({
          id: m.id,
          order: m.order,
          title: m.title,
          value: m.value,
          description: m.description,
          responsible: m.responsible || "",
          deliverable: m.deliverable || m.description || "",
          deadlineDate: m.deadlineDate || "",
          badge: m.badge,
          category: m.category || undefined,
          iconName: m.iconName,
          colorScheme: m.colorScheme,
          active: m.active,
        }))
      : defaultMonitorMetrics;

    const mappedCommitments: CommitmentItem[] = dbCommitments && dbCommitments.length > 0
      ? dbCommitments.map((c: any) => ({
          id: c.id,
          levelId: c.levelId as any,
          levelName: c.levelName,
          commitment: c.commitment,
          deliverable: c.deliverable,
          responsible: c.responsible,
          status: c.status,
          deadlineDate: c.deadlineDate || undefined,
          category: c.category || undefined,
        }))
      : commitmentsData;

    const mappedLevels: CommitmentLevel[] = dbCommitmentLevels && dbCommitmentLevels.length > 0
      ? dbCommitmentLevels.map((l: any) => ({
          id: l.id,
          name: l.name,
          shortName: l.shortName,
          badge: l.badge,
          description: l.description,
          iconName: l.iconName,
          colorScheme: l.colorScheme,
          order: l.order,
          active: l.active,
          count: mappedCommitments.filter((c) => c.levelId === l.id).length,
        }))
      : defaultCommitmentLevels;

    const mappedCategories: DocumentCategory[] =
      dbDocCategories && dbDocCategories.length > 0
        ? dbDocCategories.map((c: any) => ({
            id: c.id,
            label: c.label,
            isSystem: Boolean(c.isSystem),
          }))
        : DEFAULT_DOCUMENT_CATEGORIES;

    const mappedBoardCommitments: BoardCommitmentItem[] =
      dbBoardCommitments && dbBoardCommitments.length > 0
        ? dbBoardCommitments.map((b: any) => ({
            id: b.id,
            nivel: b.nivel,
            rubro: b.rubro,
            tematica: b.tematica,
            entregable: b.entregable,
            responsable: b.responsable,
            estado: b.estado,
            cat: b.cat,
            order: b.order,
            active: Boolean(b.active),
          }))
        : DEFAULT_BOARD_COMMITMENTS;

    return {
      pillars: mappedPillars,
      milestones: mappedMilestones,
      departments: mappedDepartments,
      documents: mappedDocuments,
      documentCategories: mappedCategories,
      conceptSteps: mappedConcepts,
      mediaItems: mappedMediaItems,
      siteConfig,
      monitorConfig,
      monitorMetrics,
      commitments: mappedCommitments,
      commitmentLevels: mappedLevels,
      boardCommitments: mappedBoardCommitments,
      sections: await getPageSections(),
    };
  } catch (error) {
    console.warn("DB offline o sin inicializar. Usando datos estáticos por defecto.");
    return {
      pillars: defaultPillars,
      milestones: defaultMilestones,
      departments: defaultDepartments,
      documents: defaultDocuments,
      documentCategories: DEFAULT_DOCUMENT_CATEGORIES,
      conceptSteps: defaultConceptSteps,
      mediaItems: defaultMediaItems,
      monitorConfig: defaultMonitorConfig,
      monitorMetrics: defaultMonitorMetrics,
      commitments: commitmentsData,
      commitmentLevels: defaultCommitmentLevels,
      boardCommitments: DEFAULT_BOARD_COMMITMENTS,
      sections: DEFAULT_PAGE_SECTIONS,
      siteConfig: {
        heroTitle: "Hacia una distribución justa 50/50",
        heroSubtitle: "Transformando la descentralización tributaria en Bolivia mediante el Acuerdo N° 001/2026 de Sucre.",
        heroCtaText: "Explorar la Agenda",
        heroCtaLink: "#pilares",
        badgeText: "Acuerdo N° 001/2026 de Sucre",
        acuerdoDateText: "5 de Agosto de 2026",
      },
    };
  }
}


