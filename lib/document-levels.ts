export type GovernmentLevelCode = "NCE" | "GAD" | "GAM" | "GAR" | "GAIOC";

export interface GovernmentLevelInfo {
  id: GovernmentLevelCode;
  label: string;
  fullName: string;
  badgeStyle: string;
}

export const DOCUMENT_GOVERNMENT_LEVELS: GovernmentLevelInfo[] = [
  {
    id: "NCE",
    label: "NCE",
    fullName: "Nivel Central del Estado",
    badgeStyle:
      "bg-sky-100 text-sky-800 dark:bg-sky-950/60 dark:text-sky-300 border-sky-300/50 dark:border-sky-700/50",
  },
  {
    id: "GAD",
    label: "GAD",
    fullName: "Gobiernos Autónomos Departamentales",
    badgeStyle:
      "bg-teal-100 text-teal-800 dark:bg-teal-950/60 dark:text-teal-300 border-teal-300/50 dark:border-teal-700/50",
  },
  {
    id: "GAM",
    label: "GAM",
    fullName: "Gobiernos Autónomos Municipales",
    badgeStyle:
      "bg-indigo-100 text-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300 border-indigo-300/50 dark:border-indigo-700/50",
  },
  {
    id: "GAR",
    label: "GAR",
    fullName: "Gobierno Autónomo Regional",
    badgeStyle:
      "bg-orange-100 text-orange-800 dark:bg-orange-950/60 dark:text-orange-300 border-orange-300/50 dark:border-orange-700/50",
  },
  {
    id: "GAIOC",
    label: "GAIOC",
    fullName: "Gobiernos Autónomos Indígena Originario Campesinos",
    badgeStyle:
      "bg-fuchsia-100 text-fuchsia-800 dark:bg-fuchsia-950/60 dark:text-fuchsia-300 border-fuchsia-300/50 dark:border-fuchsia-700/50",
  },
];

export const VALID_GOVERNMENT_LEVEL_CODES: GovernmentLevelCode[] = [
  "NCE",
  "GAD",
  "GAM",
  "GAR",
  "GAIOC",
];

const LEVEL_ORDER_INDEX: Record<GovernmentLevelCode, number> = {
  NCE: 0,
  GAD: 1,
  GAM: 2,
  GAR: 3,
  GAIOC: 4,
};

export function getGovernmentLevelInfo(code: string): GovernmentLevelInfo | undefined {
  const upper = code.trim().toUpperCase();
  return DOCUMENT_GOVERNMENT_LEVELS.find((lvl) => lvl.id === upper);
}

/**
 * Parses a serialized string (e.g. "NCE,GAD" or JSON array) or array into canonical sorted codes.
 */
export function parseGovernmentLevels(
  raw: string | string[] | null | undefined
): GovernmentLevelCode[] {
  if (!raw) return [];

  let tokens: string[] = [];
  if (Array.isArray(raw)) {
    tokens = raw;
  } else {
    const trimmed = raw.trim();
    if (!trimmed) return [];
    if (trimmed.startsWith("[")) {
      try {
        const parsed = JSON.parse(trimmed);
        if (Array.isArray(parsed)) {
          tokens = parsed.map(String);
        }
      } catch {
        tokens = trimmed.split(/[,;|]+/);
      }
    } else {
      tokens = trimmed.split(/[,;|]+/);
    }
  }

  const seen = new Set<GovernmentLevelCode>();
  for (const token of tokens) {
    const upper = String(token).trim().toUpperCase() as GovernmentLevelCode;
    if (VALID_GOVERNMENT_LEVEL_CODES.includes(upper)) {
      seen.add(upper);
    }
  }

  return Array.from(seen).sort((a, b) => LEVEL_ORDER_INDEX[a] - LEVEL_ORDER_INDEX[b]);
}

export function serializeGovernmentLevels(
  levels: GovernmentLevelCode[] | string[] | null | undefined
): string {
  if (!levels || levels.length === 0) return "";
  return parseGovernmentLevels(levels).join(",");
}

/**
 * Infers applicable government levels from document metadata when not explicitly configured yet.
 */
export function inferDocumentGovernmentLevels(doc: {
  title?: string | null;
  description?: string | null;
  category?: string | null;
}): GovernmentLevelCode[] {
  const text = `${doc.title || ""} ${doc.description || ""}`;
  const cat = (doc.category || "").toLowerCase();
  const detected = new Set<GovernmentLevelCode>();

  // NCE: Nivel Central del Estado, Órgano Ejecutivo, Ministerios, Viceministerios, Leyes/Decretos nacionales
  if (
    /\b(nce|nivel\s+central|gobierno\s+nacional|presidente\s+del\s+estado|[óo]rgano\s+ejecutivo|ministerios?|viceministerios?|mefp|autoridades\s+nacionales|acuerdo\s+n?[°º.]?\s*001)\b/i.test(
      text
    ) ||
    cat.includes("decreto") ||
    cat.includes("ley")
  ) {
    detected.add("NCE");
  }

  // GAD: Gobiernos Autónomos Departamentales / Gobernaciones
  if (
    /\b(gad|gads|gobiernos?\s+aut[óo]nomos?\s+departamentales?|gobernadores?|gobernadoras?|gobernaciones|autonom[íi]as?\s+departamentales?)\b/i.test(
      text
    )
  ) {
    detected.add("GAD");
  }

  // GAM: Gobiernos Autónomos Municipales / Sistema Asociativo Municipal (FAM, AMB, AMDE, SAM)
  if (
    /\b(gam|gams|sam|fam|amb|amdes?|acobol|agamdepaz|sistema\s+asociativo\s+municipal|gobiernos?\s+aut[óo]nomos?\s+municipales?|autonom[íi]a\s+municipal|laboral\s+municipal|fiscal\s+municipal|inversi[óo]n\s+municipal|alcaldes?|municipios)\b/i.test(
      text
    )
  ) {
    detected.add("GAM");
  }

  // GAR: Gobierno Autónomo Regional (p. ej. Gran Chaco)
  if (
    /\b(gar|gargch|gobiernos?\s+aut[óo]nomos?\s+regional(?:es)?|autonom[íi]as?\s+regional(?:es)?|regi[óo]n\s+aut[óo]noma|gran\s+chaco)\b/i.test(
      text
    )
  ) {
    detected.add("GAR");
  }

  // GAIOC: Gobiernos Autónomos Indígena Originario Campesinos / CONAIOC
  if (
    /\b(gaiocs?|aiocs?|conaioc|ind[íi]genas?\s+originari[ao]s?\s+campesin[ao]s?|autonom[íi]as?\s+ind[íi]genas?)\b/i.test(
      text
    )
  ) {
    detected.add("GAIOC");
  }

  return Array.from(detected).sort((a, b) => LEVEL_ORDER_INDEX[a] - LEVEL_ORDER_INDEX[b]);
}

/**
 * Resolves the effective government levels for a document:
 * - Uses persisted value if explicitly defined (even if empty string -> [])
 * - Otherwise falls back to document's `governmentLevels` array or metadata inference
 */
export function resolveDocumentGovernmentLevels(
  doc: {
    title?: string | null;
    description?: string | null;
    category?: string | null;
    governmentLevels?: GovernmentLevelCode[] | string[] | null;
  },
  persistedRaw?: string | null
): GovernmentLevelCode[] {
  if (persistedRaw !== undefined && persistedRaw !== null) {
    return parseGovernmentLevels(persistedRaw);
  }
  if (Array.isArray(doc.governmentLevels)) {
    return parseGovernmentLevels(doc.governmentLevels);
  }
  return inferDocumentGovernmentLevels(doc);
}
