"use client";

import { useState, useMemo, useEffect } from "react";
import { ModalPortal } from "./ModalPortal";
import {
  FileText,
  Download,
  Search,
  Eye,
  ShieldCheck,
  X,
  ExternalLink,
  Award,
  Calendar,
  Landmark,
  Paperclip,
  Presentation,
  ClipboardList,
  Scale,
  FolderOpen,
} from "lucide-react";
import { documentsList as defaultDocuments, DocumentItem } from "@/lib/agenda-data";
import {
  DOCUMENT_GOVERNMENT_LEVELS,
  GovernmentLevelCode,
  GovernmentLevelInfo,
  getGovernmentLevelInfo,
  resolveDocumentGovernmentLevels,
} from "@/lib/document-levels";

export interface DocumentCategory {
  id: string;
  label: string;
  isSystem?: boolean;
}

export const DEFAULT_DOCUMENT_CATEGORIES: DocumentCategory[] = [
  { id: "all", label: "Todos los Documentos", isSystem: true },
  { id: "Acuerdo", label: "Acuerdos" },
  { id: "Acta", label: "Actas" },
  { id: "Presentación", label: "Presentaciones" },
  { id: "Anexo", label: "Anexos" },
  { id: "Proyecto de Ley", label: "Proyectos de Ley" },
  { id: "Decreto", label: "Decretos" },
];

const LOCAL_STORAGE_KEY = "agenda5050_document_categories";

interface DocumentHubProps {
  documents?: DocumentItem[];
  initialCategories?: DocumentCategory[];
  governmentLevels?: GovernmentLevelInfo[];
}

export function DocumentHub({
  documents: propDocuments,
  initialCategories,
  governmentLevels = DOCUMENT_GOVERNMENT_LEVELS,
}: DocumentHubProps) {
  const documentsList = propDocuments && propDocuments.length > 0 ? propDocuments : defaultDocuments;
  const [docSearchQuery, setDocSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const [selectedLevel, setSelectedLevel] = useState<"all" | GovernmentLevelCode>("all");
  const [readingDoc, setReadingDoc] = useState<DocumentItem | null>(null);

  // Lista de categorías dinámica (sincronizada con el panel de administración)
  const [categoriesList, setCategoriesList] = useState<DocumentCategory[]>(
    initialCategories && initialCategories.length > 0 ? initialCategories : DEFAULT_DOCUMENT_CATEGORIES
  );

  // Sincronización con las categorías de la base de datos (y localStorage como fallback)
  useEffect(() => {
    if (initialCategories && initialCategories.length > 0) {
      setCategoriesList(initialCategories);
      return;
    }

    if (typeof window !== "undefined") {
      try {
        const stored = localStorage.getItem(LOCAL_STORAGE_KEY);
        if (stored) {
          const parsed = JSON.parse(stored);
          if (Array.isArray(parsed) && parsed.length > 0) {
            setCategoriesList(parsed);
          }
        }
      } catch (err) {
        console.error("Error al cargar categorías en DocumentHub:", err);
      }
    }
  }, [initialCategories]);

  // Escuchar cambios de categorías en tiempo real entre pestañas
  useEffect(() => {
    if (typeof window === "undefined") return;

    const handleStorageChange = (e: StorageEvent) => {
      if (e.key === LOCAL_STORAGE_KEY && e.newValue) {
        try {
          const parsed = JSON.parse(e.newValue);
          if (Array.isArray(parsed) && parsed.length > 0) {
            setCategoriesList(parsed);
          }
        } catch {
          // Ignore parse errors
        }
      }
    };

    window.addEventListener("storage", handleStorageChange);
    return () => window.removeEventListener("storage", handleStorageChange);
  }, []);

  const matchesDocSearch = (doc: DocumentItem, query: string) => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    const docLevels = resolveDocumentGovernmentLevels(doc);
    const matchesLevelsText = docLevels.some((code) => {
      const info = getGovernmentLevelInfo(code);
      return (
        code.toLowerCase().includes(q) ||
        Boolean(info && info.fullName.toLowerCase().includes(q))
      );
    });

    return (
      doc.title.toLowerCase().includes(q) ||
      doc.description.toLowerCase().includes(q) ||
      doc.date.toLowerCase().includes(q) ||
      (doc.department && doc.department.toLowerCase().includes(q)) ||
      matchesLevelsText
    );
  };

  const matchesDocCategory = (doc: DocumentItem, catId: string) => {
    if (catId === "all") return true;
    const catObj = categoriesList.find((c) => c.id === catId);
    const docCat = (doc.category || "").toLowerCase();
    return (
      docCat.includes(catId.toLowerCase()) ||
      Boolean(catObj && docCat.includes(catObj.label.toLowerCase()))
    );
  };

  const matchesDocLevel = (doc: DocumentItem, lvlId: "all" | GovernmentLevelCode) => {
    if (lvlId === "all") return true;
    const docLevels = resolveDocumentGovernmentLevels(doc);
    return docLevels.includes(lvlId);
  };

  // Filtro dinámico combinado por búsqueda, categoría y nivel de gobierno
  const filteredDocs = useMemo(() => {
    return documentsList.filter(
      (doc) =>
        matchesDocSearch(doc, docSearchQuery) &&
        matchesDocCategory(doc, selectedCategory) &&
        matchesDocLevel(doc, selectedLevel)
    );
  }, [documentsList, docSearchQuery, selectedCategory, selectedLevel, categoriesList]);

  // Conteo de documentos por categoría (respetando nivel y búsqueda activos)
  const getCategoryCount = (catId: string) => {
    return documentsList.filter(
      (d) =>
        matchesDocSearch(d, docSearchQuery) &&
        matchesDocLevel(d, selectedLevel) &&
        matchesDocCategory(d, catId)
    ).length;
  };

  // Conteo de documentos por nivel de gobierno (respetando categoría y búsqueda activas)
  const getLevelCount = (lvlId: "all" | GovernmentLevelCode) => {
    return documentsList.filter(
      (d) =>
        matchesDocSearch(d, docSearchQuery) &&
        matchesDocCategory(d, selectedCategory) &&
        matchesDocLevel(d, lvlId)
    ).length;
  };

  const activeLevelInfo =
    selectedLevel !== "all" ? getGovernmentLevelInfo(selectedLevel) : undefined;
  const hasActiveFilters =
    Boolean(docSearchQuery.trim()) || selectedCategory !== "all" || selectedLevel !== "all";

  // Helper para asignar icono según categoría
  const getCategoryIcon = (category: string) => {
    const cat = (category || "").toLowerCase();
    if (cat.includes("acuerdo")) return ShieldCheck;
    if (cat.includes("acta")) return ClipboardList;
    if (cat.includes("presenta")) return Presentation;
    if (cat.includes("anexo")) return Paperclip;
    if (cat.includes("ley") || cat.includes("decreto")) return Scale;
    return FileText;
  };

  // Helper para colores semánticos de categorías
  const getCategoryBadgeStyle = (category: string) => {
    const cat = (category || "").toLowerCase();
    if (cat.includes("acuerdo")) {
      return "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 border-emerald-300/40";
    }
    if (cat.includes("acta")) {
      return "bg-blue-100 text-blue-800 dark:bg-blue-950/60 dark:text-blue-300 border-blue-300/40";
    }
    if (cat.includes("presenta")) {
      return "bg-purple-100 text-purple-800 dark:bg-purple-950/60 dark:text-purple-300 border-purple-300/40";
    }
    if (cat.includes("anexo")) {
      return "bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 border-amber-300/40";
    }
    if (cat.includes("ley") || cat.includes("decreto")) {
      return "bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300 border-rose-300/40";
    }
    return "bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-slate-300 border-slate-300/40";
  };

  return (
    <section
      id="descargas"
      className="bg-slate-50 dark:bg-[#101620] py-20 border-t border-slate-200 dark:border-amber-500/20 transition-colors duration-300"
    >
      <div className="container-page max-w-5xl space-y-8">
        {/* Header de la Sección */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
          <div className="max-w-2xl">
            <span className="rounded-md bg-emerald-100 dark:bg-emerald-950/60 px-2.5 py-1 text-xs font-black uppercase text-emerald-800 dark:text-emerald-400">
              Centro de descargas
            </span>
            <h2 className="mt-3 text-3xl sm:text-4xl font-black text-slate-900 dark:text-white tracking-tight">
              Repositorio Documental Oficial
            </h2>
            <p className="mt-2 text-base text-slate-600 dark:text-slate-300 font-medium">
              Acceso abierto, directo e íntegro a los acuerdos oficiales suscritos, actas de mesas técnicas, presentaciones, anexos y anteproyectos normativos del proceso autonómico 50/50.
            </p>
          </div>

          {/* Buscador Rápido */}
          <div className="relative min-w-[280px]">
            <Search className="absolute left-3.5 top-3.5 text-slate-400 dark:text-slate-500" size={17} />
            <input
              type="text"
              placeholder="Buscar por título, nivel, contenido o fecha..."
              value={docSearchQuery}
              onChange={(e) => setDocSearchQuery(e.target.value)}
              className="w-full rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 py-3 pl-10 pr-8 text-xs font-semibold text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:ring-2 focus:ring-emerald-500 focus:outline-hidden shadow-xs transition"
            />
            {docSearchQuery && (
              <button
                type="button"
                onClick={() => setDocSearchQuery("")}
                className="absolute right-3 top-3 text-slate-400 hover:text-slate-700 dark:hover:text-white transition"
                title="Limpiar búsqueda"
              >
                <X size={15} />
              </button>
            )}
          </div>
        </div>

        {/* Panel de Filtros: Categoría Documental + Nivel de Gobierno */}
        <div className="space-y-3">
          {/* Fila 1: Barra de Filtros por Categoría */}
          <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
            {categoriesList.map((cat) => {
              const count = getCategoryCount(cat.id);
              const isSelected = selectedCategory === cat.id;

              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setSelectedCategory(cat.id)}
                  className={`flex items-center gap-2 px-4 py-2 rounded-2xl text-xs font-black whitespace-nowrap transition-all ${
                    isSelected
                      ? "bg-slate-900 dark:bg-white text-white dark:text-slate-900 shadow-md scale-[1.02]"
                      : "bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800"
                  }`}
                >
                  <span>{cat.label}</span>
                  <span
                    className={`text-[10px] px-1.5 py-0.5 rounded-full font-bold tabular-nums ${
                      isSelected
                        ? "bg-white/20 dark:bg-slate-900/20 text-white dark:text-slate-900"
                        : "bg-slate-100 dark:bg-slate-800 text-slate-500"
                    }`}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Fila 2: Barra de Filtros por Nivel de Gobierno (NCE, GAD, GAM, GAR, GAIOC) */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white/80 dark:bg-slate-900/60 px-3.5 py-2.5 shadow-2xs">
            <div className="flex items-center gap-2 overflow-x-auto scrollbar-none">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider text-slate-500 dark:text-slate-400 pr-1 shrink-0">
                <Landmark size={13} className="text-emerald-600 dark:text-emerald-400" />
                <span>Nivel de Gobierno:</span>
              </span>

              <button
                type="button"
                onClick={() => setSelectedLevel("all")}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-black whitespace-nowrap transition-all ${
                  selectedLevel === "all"
                    ? "bg-emerald-600 dark:bg-emerald-500 text-white dark:text-[#0F2942] shadow-xs"
                    : "bg-slate-100/80 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800 border border-transparent"
                }`}
                title="Mostrar documentos de todos los niveles de gobierno"
              >
                <span>Todos</span>
                <span
                  className={`text-[10px] px-1.5 py-0.5 rounded-full font-bold tabular-nums ${
                    selectedLevel === "all"
                      ? "bg-white/20 dark:bg-[#0F2942]/15 text-white dark:text-[#0F2942]"
                      : "bg-white dark:bg-slate-900 text-slate-500 dark:text-slate-400"
                  }`}
                >
                  {getLevelCount("all")}
                </span>
              </button>

              {governmentLevels.map((lvl) => {
                const count = getLevelCount(lvl.id);
                const isSelected = selectedLevel === lvl.id;

                return (
                  <button
                    key={lvl.id}
                    type="button"
                    onClick={() => setSelectedLevel(isSelected ? "all" : lvl.id)}
                    title={`${lvl.fullName} (${lvl.label})`}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-black whitespace-nowrap transition-all ${
                      isSelected
                        ? "bg-emerald-600 dark:bg-emerald-500 text-white dark:text-[#0F2942] shadow-xs scale-[1.02]"
                        : "bg-slate-100/80 dark:bg-slate-800/80 text-slate-700 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800 border border-slate-200/60 dark:border-slate-700/60"
                    }`}
                  >
                    <span>{lvl.label}</span>
                    <span
                      className={`text-[10px] px-1.5 py-0.5 rounded-full font-bold tabular-nums ${
                        isSelected
                          ? "bg-white/20 dark:bg-[#0F2942]/15 text-white dark:text-[#0F2942]"
                          : "bg-white dark:bg-slate-900 text-slate-500 dark:text-slate-400"
                      }`}
                    >
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>

            {activeLevelInfo && (
              <div className="flex items-center gap-2 text-[11px] font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-500/10 border border-emerald-500/20 px-2.5 py-1 rounded-xl shrink-0">
                <span className="truncate max-w-[260px] sm:max-w-none">
                  {activeLevelInfo.fullName}
                </span>
                <button
                  type="button"
                  onClick={() => setSelectedLevel("all")}
                  className="hover:text-emerald-900 dark:hover:text-white transition"
                  title="Quitar filtro de nivel de gobierno"
                >
                  <X size={13} />
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Listado en Forma de Lista Profesional */}
        {filteredDocs.length === 0 ? (
          <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-12 text-center space-y-3">
            <div className="h-14 w-14 mx-auto rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-400 flex items-center justify-center">
              <FolderOpen size={28} />
            </div>
            <h3 className="text-base font-black text-slate-900 dark:text-white">
              No se encontraron documentos
            </h3>
            <p className="text-xs text-slate-500 max-w-sm mx-auto">
              No hay archivos que coincidan con la búsqueda, categoría o nivel de gobierno seleccionado.
            </p>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={() => {
                  setDocSearchQuery("");
                  setSelectedCategory("all");
                  setSelectedLevel("all");
                }}
                className="mt-2 text-xs font-bold text-emerald-600 dark:text-emerald-400 underline cursor-pointer"
              >
                Limpiar filtros
              </button>
            )}
          </div>
        ) : (
          <div className="max-h-[620px] overflow-y-auto space-y-3 pr-1.5 sm:pr-2 p-1 custom-scrollbar">
            {filteredDocs.map((doc) => {
              const IconComponent = getCategoryIcon(doc.category);
              const badgeStyle = getCategoryBadgeStyle(doc.category);
              const docLevels = resolveDocumentGovernmentLevels(doc);
              const safeUrl = doc.fileUrl || "/Acuerdo-001-2026-Agenda-50-50.pdf";

              return (
                <article
                  key={doc.id}
                  className={`group rounded-3xl border transition-all duration-200 bg-white dark:bg-slate-900 p-5 sm:p-6 shadow-xs hover:shadow-md hover:border-emerald-500/40 flex flex-col md:flex-row md:items-center justify-between gap-5 ${
                    doc.featured
                      ? "border-emerald-500/30 dark:border-emerald-500/30 ring-1 ring-emerald-500/10"
                      : "border-slate-200/90 dark:border-slate-800"
                  }`}
                >
                  {/* Left Column: Icon & Document Details */}
                  <div className="flex items-start gap-4 flex-1">
                    <div className="grid h-12 w-12 place-items-center rounded-2xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5 group-hover:bg-emerald-500 group-hover:text-white transition-colors duration-300">
                      <IconComponent size={22} />
                    </div>

                    <div className="space-y-1.5 flex-1 min-w-0">
                      {/* Meta Tags: Category, Government Levels, Featured, Date, Size */}
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`rounded-full border px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider ${badgeStyle}`}
                        >
                          {doc.category}
                        </span>

                        {docLevels.map((lvlCode) => {
                          const lvlMeta = getGovernmentLevelInfo(lvlCode);
                          const isLvlActive = selectedLevel === lvlCode;
                          return (
                            <button
                              key={lvlCode}
                              type="button"
                              onClick={() =>
                                setSelectedLevel(isLvlActive ? "all" : lvlCode)
                              }
                              title={
                                lvlMeta
                                  ? `Filtrar por ${lvlMeta.fullName} (${lvlMeta.label})`
                                  : lvlCode
                              }
                              className={`rounded-full border px-2 py-0.5 text-[10px] font-black uppercase tracking-wider transition cursor-pointer ${
                                isLvlActive
                                  ? "bg-emerald-600 text-white border-emerald-600 dark:bg-emerald-500 dark:text-[#0F2942] dark:border-emerald-500"
                                  : lvlMeta?.badgeStyle ||
                                    "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 border-slate-300/40"
                              }`}
                            >
                              {lvlCode}
                            </button>
                          );
                        })}

                        {doc.featured && (
                          <span className="flex items-center gap-1 rounded-full bg-amber-400/10 dark:bg-amber-400/20 text-amber-700 dark:text-amber-300 border border-amber-400/30 px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider">
                            <Award size={11} /> Documento Oficial
                          </span>
                        )}

                        <span className="flex items-center gap-1 text-[11px] font-bold text-slate-500 dark:text-slate-400">
                          <Calendar size={12} /> {doc.date}
                        </span>

                        <span className="text-[11px] font-extrabold text-slate-400 dark:text-slate-500">
                          • PDF ({doc.fileSize})
                        </span>
                      </div>

                      {/* Title */}
                      <h3 className="text-base sm:text-lg font-black text-slate-900 dark:text-white leading-snug group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors">
                        {doc.title}
                      </h3>

                      {/* Description */}
                      <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed font-medium line-clamp-2">
                        {doc.description}
                      </p>
                    </div>
                  </div>

                  {/* Right Column: Actions (Preview & Download) */}
                  <div className="flex items-center gap-2.5 shrink-0 pt-3 md:pt-0 border-t md:border-t-0 border-slate-100 dark:border-slate-800">
                    <button
                      type="button"
                      onClick={() => setReadingDoc(doc)}
                      className="flex-1 md:flex-none flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-2xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-black transition active:scale-95"
                      title="Previsualizar documento PDF en pantalla completa"
                    >
                      <Eye size={15} className="text-emerald-600 dark:text-emerald-400" />
                      <span>Previsualizar</span>
                    </button>

                    <a
                      href={safeUrl}
                      download
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex-1 md:flex-none flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-2xl bg-emerald-500 hover:bg-emerald-600 text-[#0F2942] text-xs font-black shadow-xs hover:shadow-md transition active:scale-95"
                      title="Descargar archivo PDF oficial"
                    >
                      <Download size={15} />
                      <span>Descargar</span>
                    </a>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>

      {/* Visor Modal de PDF Interactivo (Previsualización) */}
      {readingDoc && (
        <ModalPortal>
          <div className="fixed inset-0 z-[200] flex flex-col bg-black/80 backdrop-blur-md p-2 sm:p-4 md:p-6 animate-in fade-in duration-200">
            <div className="w-full h-full flex flex-col rounded-3xl bg-white dark:bg-slate-900 shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden">
              {/* Modal Header */}
              <div className="flex justify-between items-center px-4 sm:px-6 py-3.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 shrink-0">
                <div className="flex items-center gap-2 sm:gap-2.5 min-w-0 pr-4">
                  <span className="rounded-md bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-400 px-2.5 py-1 text-xs font-black uppercase shrink-0">
                    {readingDoc.category}
                  </span>
                  {resolveDocumentGovernmentLevels(readingDoc).map((lvlCode) => {
                    const lvlMeta = getGovernmentLevelInfo(lvlCode);
                    return (
                      <span
                        key={lvlCode}
                        title={lvlMeta?.fullName || lvlCode}
                        className={`hidden sm:inline-flex rounded-md border px-2 py-0.5 text-[10px] font-black uppercase shrink-0 ${
                          lvlMeta?.badgeStyle || ""
                        }`}
                      >
                        {lvlCode}
                      </span>
                    );
                  })}
                  <h3 className="text-xs sm:text-sm font-black text-slate-900 dark:text-white truncate">
                    {readingDoc.title}
                  </h3>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <a
                    href={readingDoc.fileUrl || "/Acuerdo-001-2026-Agenda-50-50.pdf"}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hidden sm:flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs font-bold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 transition"
                    title="Abrir en pestaña nueva"
                  >
                    <ExternalLink size={13} />
                    <span>Abrir en pestaña</span>
                  </a>

                  <a
                    href={readingDoc.fileUrl || "/Acuerdo-001-2026-Agenda-50-50.pdf"}
                    download
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-[#0F2942] px-3.5 py-1.5 text-xs font-black transition shadow-xs"
                  >
                    <Download size={13} />
                    <span>Descargar</span>
                  </a>

                  <button
                    type="button"
                    onClick={() => setReadingDoc(null)}
                    className="rounded-xl bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 p-2 text-slate-700 dark:text-slate-200 transition"
                    title="Cerrar visor"
                  >
                    <X size={18} />
                  </button>
                </div>
              </div>

              {/* Embedded PDF Viewer */}
              <div className="flex-1 w-full h-full bg-slate-950 relative">
                <iframe
                  src={`${readingDoc.fileUrl || "/Acuerdo-001-2026-Agenda-50-50.pdf"}#toolbar=1&navpanes=0`}
                  className="w-full h-full border-none"
                  title={`Visor PDF: ${readingDoc.title}`}
                />
              </div>
            </div>
          </div>
        </ModalPortal>
      )}
    </section>
  );
}
