import type { Product } from '@plentymarkets/shop-api';

/**
 * Regula Organic: recognise an attribute that repeats the net pack weight.
 * Only one-to-one mappings qualify. Real independent attributes keep the
 * standard PlentyONE unit/attribute filtering.
 */
const weightInGrams = (label: string): number | undefined => {
  if (typeof label !== 'string') return undefined;
  const match = label
    .trim()
    .toLowerCase()
    .match(/^(\d+(?:[.,]\d+)?)\s*(g|gramm|gram|grams|kg|kilogramm|kilogram|kilograms)$/u);
  if (!match) return undefined;
  const amount = Number(match[1]?.replace(',', '.'));
  const factor = /^(kg|kilo)/.test(match[2] ?? '') ? 1000 : 1;
  return amount * factor;
};

export const hasMirroredPackSize = (product: Product): boolean => {
  const map = product.variationAttributeMap;
  const attribute = map?.attributes?.[0];
  if (!map || map.attributes?.length !== 1 || !attribute) return false;

  if (
    typeof attribute.name !== 'string' ||
    !/^(packungsgr(?:ö|oe|o)(?:ß|ss)e|pack size|package size)$/iu.test(attribute.name.trim())
  ) {
    return false;
  }

  if (!['dropdown', 'box', 'image'].includes(attribute.type)) return false;

  const weightByValue = new Map(
    (attribute.values ?? []).map((value) => [value.attributeValueId, weightInGrams(value.name)]),
  );
  const unitsByValue = new Map<number, number>();
  const valuesByUnit = new Map<number, number>();
  const variationByValue = new Map<number, number>();

  for (const variation of map.variations ?? []) {
    // An unassigned, non-salable virtual parent isn't an actual pack size.
    if (!variation.isSalable && !variation.attributes?.length) continue;

    const value = variation.attributes?.[0];
    const unitId = variation.unitCombinationId;
    if (variation.attributes?.length !== 1 || !value || value.attributeId !== attribute.attributeId || !unitId) {
      return false;
    }

    const attributeWeight = weightByValue.get(value.attributeValueId);
    const unitWeight = weightInGrams(variation.unitName);
    if (attributeWeight === undefined || unitWeight === undefined || attributeWeight !== unitWeight) return false;

    const valueId = value.attributeValueId;
    const variationId = Number(variation.variationId);
    if (!variationId) return false;
    if (unitsByValue.has(valueId) && unitsByValue.get(valueId) !== unitId) return false;
    if (valuesByUnit.has(unitId) && valuesByUnit.get(unitId) !== valueId) return false;
    if (variationByValue.has(valueId) && variationByValue.get(valueId) !== variationId) return false;

    unitsByValue.set(valueId, unitId);
    valuesByUnit.set(unitId, valueId);
    variationByValue.set(valueId, variationId);
  }

  return unitsByValue.size > 1;
};
