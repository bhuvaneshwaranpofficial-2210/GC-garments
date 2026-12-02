import { getPrisma } from '../prisma';

export interface TailoringQuoteInput {
  garmentId: string;
  fabricId?: string;
  customerProvidedFabric?: boolean;
  designIds?: string[];
  workIds?: string[];
}

export interface TailoringQuoteResult {
  garmentName: string;
  basePrice: number;
  fabricCharge: number;
  designCharges: number;
  additionalWorkCharges: number;
  deliveryCharge: number;
  totalAmount: number;
  advancePercentage: number;
  advanceAmount: number;
  balanceDue: number;
  turnaroundDays: number;
}

export async function calculateTailoringQuotation(
  input: TailoringQuoteInput
): Promise<TailoringQuoteResult> {
  const prisma = getPrisma();
  const garment = await prisma.tailoringGarment.findFirst({
    where: {
      garmentId: input.garmentId,
      isActive: true,
    },
  });
  if (!garment) {
    throw new Error('Selected garment is unavailable.');
  }

  let fabricCharge = 0;
  if (!input.customerProvidedFabric && input.fabricId) {
    const fabric = await prisma.tailoringFabric.findFirst({
      where: {
        fabricId: input.fabricId,
        isActive: true,
      },
    });
    if (!fabric) {
      throw new Error('Selected fabric is unavailable.');
    }
    fabricCharge = Math.round(Number(fabric.pricePerMetre) * Number(fabric.defaultMetres || 2));
  }

  let designCharges = 0;
  if (Array.isArray(input.designIds) && input.designIds.length > 0) {
    const designs = await prisma.tailoringDesign.findMany({
      where: {
        designId: { in: input.designIds },
        isActive: true,
      },
    });
    for (const d of designs) {
      designCharges += Number(d.additionalPrice || 0);
    }
  }

  let additionalWorkCharges = 0;
  if (Array.isArray(input.workIds) && input.workIds.length > 0) {
    const works = await prisma.tailoringWork.findMany({
      where: {
        workId: { in: input.workIds },
        isActive: true,
      },
    });
    for (const w of works) {
      additionalWorkCharges += Number(w.price || 0);
    }
  }

  const settings = await prisma.tailoringSettings.findUnique({ where: { key: 'GLOBAL' } });
  const advancePercentage = settings ? Number(settings.advancePercentage) : 50;
  const deliveryCharge = settings ? Number(settings.deliveryCharge) : 0;

  const basePrice = Number(garment.basePrice || 0);
  const totalAmount = Math.max(
    0,
    basePrice + fabricCharge + designCharges + additionalWorkCharges + deliveryCharge
  );
  const advanceAmount = Math.ceil((totalAmount * advancePercentage) / 100);
  const balanceDue = Math.max(0, totalAmount - advanceAmount);

  return {
    garmentName: garment.name,
    basePrice,
    fabricCharge,
    designCharges,
    additionalWorkCharges,
    deliveryCharge,
    totalAmount,
    advancePercentage,
    advanceAmount,
    balanceDue,
    turnaroundDays: Number(garment.turnaroundDays || 7),
  };
}
