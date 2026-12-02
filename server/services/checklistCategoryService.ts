import { ChecklistDepartment } from '../models/OrderChecklistTask';

export interface CanonicalCategoryMapping {
  canonicalKey: string;
  displayName: string;
  taxonomy: 'STOREFRONT' | 'TAILORING' | 'SHARED';
  aliases: string[];
}

/**
 * Explicit, verified category mapping layer between Storefront, Tailoring Catalogue,
 * and Order garmentQuantities taxonomies. Only confirmed business equivalents are aliased.
 */
export const CATEGORY_MAPPINGS: CanonicalCategoryMapping[] = [
  {
    canonicalKey: 'blouse',
    displayName: 'Blouse',
    taxonomy: 'TAILORING',
    aliases: ['blouse', 'blouses'],
  },
  {
    canonicalKey: 'churidar',
    displayName: 'Chudidhar / Churidar',
    taxonomy: 'TAILORING',
    aliases: ['chudidhar', 'churidar', 'churidar sets', 'chudidhar sets'],
  },
  {
    canonicalKey: 'kurti',
    displayName: 'Kurthi / Kurti',
    taxonomy: 'SHARED',
    aliases: ['kurthi', 'kurti', 'kurtis', 'kurtis / tops'],
  },
  {
    canonicalKey: 'saree',
    displayName: 'Saree',
    taxonomy: 'SHARED',
    aliases: ['saree', 'sarees', 'sarees (pico / falls)'],
  },
  {
    canonicalKey: 'nighty',
    displayName: 'Nighty',
    taxonomy: 'TAILORING',
    aliases: ['nighty', 'nighties', 'nighties / gowns'],
  },
  {
    canonicalKey: 'lehanga',
    displayName: 'Lehanga',
    taxonomy: 'TAILORING',
    aliases: ['lehanga', 'lehenga'],
  },
  {
    canonicalKey: 'salwar',
    displayName: 'Salwar',
    taxonomy: 'TAILORING',
    aliases: ['salwar', 'salwar suits', 'salwar suit'],
  },
  {
    canonicalKey: 'bottoms',
    displayName: 'Bottoms',
    taxonomy: 'TAILORING',
    aliases: ['bottoms', 'bottom', 'bottoms / pants'],
  },
  {
    canonicalKey: 'falls',
    displayName: 'Falls',
    taxonomy: 'TAILORING',
    aliases: ['falls', 'falls attachment'],
  },
  {
    canonicalKey: 'dupatta',
    displayName: 'Dupatta',
    taxonomy: 'TAILORING',
    aliases: ['dupatta', 'dupatta finish'],
  },
  {
    canonicalKey: 'anarkali_frock',
    displayName: 'Anarkali / Frock',
    taxonomy: 'SHARED',
    aliases: ['anarkali / frock', 'anarkali', 'frock'],
  },
  // Storefront-specific top categories kept distinct
  {
    canonicalKey: 'gagra_top',
    displayName: 'Gagra Top',
    taxonomy: 'STOREFRONT',
    aliases: ['gagra top'],
  },
  {
    canonicalKey: 'skirt_top',
    displayName: 'Skirt Top',
    taxonomy: 'STOREFRONT',
    aliases: ['skirt top'],
  },
  {
    canonicalKey: 'jean_top',
    displayName: 'Jean Top',
    taxonomy: 'STOREFRONT',
    aliases: ['jean top'],
  },
  {
    canonicalKey: 'short_top',
    displayName: 'Short Top',
    taxonomy: 'STOREFRONT',
    aliases: ['short top'],
  },
  {
    canonicalKey: 'long_top',
    displayName: 'Long Top',
    taxonomy: 'STOREFRONT',
    aliases: ['long top'],
  },
];

const ALIAS_TO_CANONICAL = new Map<string, string>();
for (const entry of CATEGORY_MAPPINGS) {
  for (const alias of entry.aliases) {
    ALIAS_TO_CANONICAL.set(alias.trim().toLowerCase(), entry.canonicalKey);
  }
}

export function normalizeCategoryKey(category: string): string {
  const cleaned = String(category || '').trim().toLowerCase();
  if (!cleaned) return '';
  return ALIAS_TO_CANONICAL.get(cleaned) || cleaned;
}

export function categoriesMatch(orderCategory: string, templateCategory: string): boolean {
  const a = String(orderCategory || '').trim().toLowerCase();
  const b = String(templateCategory || '').trim().toLowerCase();
  if (!a || !b) return false;
  if (a === b) return true;
  return normalizeCategoryKey(a) === normalizeCategoryKey(b);
}

export interface ChecklistTemplateLike {
  templateId: string;
  name?: string;
  department: ChecklistDepartment;
  garmentCategories?: string[];
  isActive?: boolean;
  version?: number;
  tasks?: {
    taskId?: string;
    title: string;
    mandatory?: boolean;
    orderIndex?: number;
  }[];
}

export interface GeneratedChecklistTask {
  taskId: string;
  orderId: string;
  department: ChecklistDepartment;
  title: string;
  mandatory: boolean;
  orderIndex: number;
  status: 'PENDING';
  templateId?: string;
  templateVersion?: number;
}

export function selectChecklistTasksForOrder(
  orderId: string,
  orderCategories: string[],
  activeTemplates: ChecklistTemplateLike[],
  defaultChecklist: {
    taskId: string;
    department: ChecklistDepartment;
    title: string;
    mandatory: boolean;
    orderIndex: number;
  }[]
): { tasks: GeneratedChecklistTask[]; matchedTemplateIds: string[]; usedFallback: boolean } {
  const cleanOrderCats = orderCategories.map((c) => String(c || '').trim()).filter(Boolean);

  const matchedTemplates = activeTemplates.filter((tpl) => {
    if (tpl.isActive === false) return false;
    const tplCats = Array.isArray(tpl.garmentCategories) ? tpl.garmentCategories : [];
    if (tplCats.length === 0) return true; // Global template
    return tplCats.some((tplCat) =>
      cleanOrderCats.some((ordCat) => categoriesMatch(ordCat, tplCat))
    );
  });

  if (matchedTemplates.length === 0) {
    return {
      tasks: defaultChecklist.map((t) => ({
        ...t,
        orderId,
        status: 'PENDING' as const,
        templateId: 'DEFAULT_ORDER_CHECKLIST',
        templateVersion: 1,
      })),
      matchedTemplateIds: [],
      usedFallback: true,
    };
  }

  const seenTaskIds = new Set<string>();
  const docs: GeneratedChecklistTask[] = [];
  let idx = 1;

  for (const tpl of matchedTemplates) {
    const sortedTasks = [...(tpl.tasks || [])].sort(
      (a, b) => (a.orderIndex ?? 0) - (b.orderIndex ?? 0)
    );
    for (const t of sortedTasks) {
      const tid = String(t.taskId || `${tpl.department}-${idx}`);
      if (seenTaskIds.has(tid)) continue;
      seenTaskIds.add(tid);
      docs.push({
        taskId: tid,
        orderId,
        department: tpl.department,
        title: t.title,
        mandatory: t.mandatory !== false,
        orderIndex: idx++,
        status: 'PENDING',
        templateId: tpl.templateId,
        templateVersion: tpl.version || 1,
      });
    }
  }

  if (docs.length === 0) {
    return {
      tasks: defaultChecklist.map((t) => ({
        ...t,
        orderId,
        status: 'PENDING' as const,
        templateId: 'DEFAULT_ORDER_CHECKLIST',
        templateVersion: 1,
      })),
      matchedTemplateIds: [],
      usedFallback: true,
    };
  }

  return {
    tasks: docs,
    matchedTemplateIds: matchedTemplates.map((t) => t.templateId),
    usedFallback: false,
  };
}
