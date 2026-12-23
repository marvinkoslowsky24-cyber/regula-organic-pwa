import ProductFixture from '../../../utils/__tests__/__fixtures__/Product';
import type { Product } from '@plentymarkets/shop-api';
import { deepClone } from '~/utils/jsonHelper';
import { hasMirroredPackSize } from '~/utils/packSizeVariation';

const MultiAttributeProductFixture: Product = {
  ...deepClone(ProductFixture),
  variationAttributeMap: {
    attributes: [
      {
        attributeId: 1,
        position: 1,
        name: 'Color',
        type: 'dropdown',
        values: [
          { attributeValueId: 1, position: 1, name: 'Red', imageUrl: '' },
          { attributeValueId: 2, position: 2, name: 'Blue', imageUrl: '' },
        ],
      },
      {
        attributeId: 2,
        position: 2,
        name: 'Size',
        type: 'dropdown',
        values: [
          { attributeValueId: 3, position: 1, name: 'S', imageUrl: '' },
          { attributeValueId: 4, position: 2, name: 'M', imageUrl: '' },
        ],
      },
    ],
    variations: [
      {
        variationId: 1101,
        isSalable: true,
        unitCombinationId: 9,
        unitId: 5,
        unitName: '2 liter',
        attributes: [
          { attributeId: 1, attributeValueId: 1 },
          { attributeId: 2, attributeValueId: 3 },
        ],
      },
      {
        variationId: 1102,
        isSalable: true,
        unitCombinationId: 9,
        unitId: 5,
        unitName: '2 liter',
        attributes: [
          { attributeId: 1, attributeValueId: 2 },
          { attributeId: 2, attributeValueId: 4 },
        ],
      },
    ],
  },
};

describe('useProductAttributes', () => {
  it('should initialize state correctly', () => {
    const { attributes, attributeValues, combinations, itemId, variationId } = useProductAttributes();

    expect(attributes.value).toEqual([]);
    expect(attributeValues.value).toEqual({});
    expect(combinations.value).toEqual([]);
    expect(itemId.value).toBe(0);
    expect(variationId.value).toBe(0);
  });

  it('should update attribute values', () => {
    const { setAttribute, updateValue, attributeValues } = useProductAttributes();
    setAttribute(ProductFixture, true);
    updateValue(1, 1);

    expect(attributeValues.value).toEqual({ 1: 1 });
  });

  it('should should return empty object if value is not found during update', () => {
    const { setAttribute, updateValue, attributeValues } = useProductAttributes();
    setAttribute(ProductFixture, true);
    updateValue(1, 2);

    expect(attributeValues.value).toEqual({});
  });

  it('should get the correct combination of attributes', () => {
    const { setAttribute, getCombination } = useProductAttributes();

    setAttribute(ProductFixture, true);
    const combination = getCombination();

    expect(combination).toEqual({
      attributes: [],
      isSalable: true,
      unitCombinationId: 9,
      unitId: 5,
      unitName: '2 liter',
      variationId: 1100,
    });
  });

  it('should get the correct attribute value', () => {
    const { setAttribute, updateValue, getValue } = useProductAttributes();
    setAttribute(ProductFixture, true);
    updateValue(1, 1);

    const value = getValue(1);

    expect(value).toBe(1);
  });

  it('should disable values that are not part of any combination with the selected attribute', () => {
    const { setAttribute, updateValue, attributes } = useProductAttributes();
    setAttribute(MultiAttributeProductFixture, false);
    updateValue(1, 1);

    const sizeAttribute = attributes.value.find((attribute) => attribute.attributeId === 2);
    const disabledValueIds = sizeAttribute?.values
      .filter((value) => value.disabled)
      .map((value) => value.attributeValueId);
    const enabledValueIds = sizeAttribute?.values
      .filter((value) => !value.disabled)
      .map((value) => value.attributeValueId);

    expect(enabledValueIds).toEqual([3]);
    expect(disabledValueIds).toEqual([4]);
  });

  it('should re-enable values once the blocking selection is cleared', () => {
    const { setAttribute, updateValue, attributes } = useProductAttributes();
    setAttribute(MultiAttributeProductFixture, false);
    updateValue(1, 1);
    updateValue(1, undefined);

    const sizeAttribute = attributes.value.find((attribute) => attribute.attributeId === 2);
    const disabledValueIds = sizeAttribute?.values
      .filter((value) => value.disabled)
      .map((value) => value.attributeValueId);

    expect(disabledValueIds).toEqual([]);
  });

  it('should resolve the matching variation once a full combination is selected', () => {
    const { setAttribute, updateValue, getCombination } = useProductAttributes();
    setAttribute(MultiAttributeProductFixture, false);
    updateValue(1, 2);
    updateValue(2, 4);

    const combination = getCombination();

    expect(combination?.variationId).toBe(1102);
  });
});

const packSizeProduct = (): Product => ({
  ...deepClone(ProductFixture),
  variation: { ...deepClone(ProductFixture.variation), id: 32453, unitCombinationId: 30 },
  variationAttributeMap: {
    attributes: [
      {
        attributeId: 5,
        position: 1,
        name: 'Packungsgröße',
        type: 'dropdown',
        values: [
          { attributeValueId: 51, position: 1, name: '30 g', imageUrl: '' },
          { attributeValueId: 52, position: 2, name: '300 Gramm', imageUrl: '' },
        ],
      },
    ],
    variations: [
      {
        variationId: 32453,
        isSalable: true,
        unitCombinationId: 30,
        unitId: 5,
        unitName: '30 Gramm',
        attributes: [{ attributeId: 5, attributeValueId: 51 }],
      },
      {
        variationId: 32452,
        isSalable: true,
        unitCombinationId: 300,
        unitId: 5,
        unitName: '0,3 Kilogramm',
        attributes: [{ attributeId: 5, attributeValueId: 52 }],
      },
    ],
  },
});

describe('Regula Organic mirrored pack sizes', () => {
  it('recognises matching weight attributes even when written in different units', () => {
    expect(hasMirroredPackSize(packSizeProduct())).toBe(true);
  });

  it('does not recognise an independent second attribute', () => {
    expect(hasMirroredPackSize(MultiAttributeProductFixture)).toBe(false);
  });

  it('does not recognise a non-matching pack size and unit', () => {
    const product = packSizeProduct();
    const combination = product.variationAttributeMap?.variations[1];
    if (!combination) throw new Error('Missing fixture variation');
    combination.unitName = '500 Gramm';
    expect(hasMirroredPackSize(product)).toBe(false);
  });

  it('does not recognise a pack size with more than one underlying variation', () => {
    const product = packSizeProduct();
    const map = product.variationAttributeMap;
    if (!map?.variations[1]) throw new Error('Missing fixture variation');
    map.variations.push({ ...map.variations[1], variationId: 99999 });
    expect(hasMirroredPackSize(product)).toBe(false);
  });

  it('does not recognise a unit-only item', () => {
    const product = packSizeProduct();
    if (!product.variationAttributeMap) throw new Error('Missing fixture map');
    product.variationAttributeMap.attributes = [];
    expect(hasMirroredPackSize(product)).toBe(false);
  });

  it('ignores a non-salable virtual parent without attributes', () => {
    const product = packSizeProduct();
    const map = product.variationAttributeMap;
    if (!map?.variations[0]) throw new Error('Missing fixture variation');
    map.variations.push({ ...map.variations[0], variationId: 32450, attributes: [], isSalable: false });
    expect(hasMirroredPackSize(product)).toBe(true);
  });

  it('preselects the loaded 30 g variation and permits a direct switch to 300 g and back', () => {
    const { setAttribute, attributes, updateValue, getCombination, getValue } = useProductAttributes();
    setAttribute(packSizeProduct(), false);

    expect(getValue(5)).toBe(51);
    expect(getCombination()?.variationId).toBe(32453);
    expect(attributes.value[0]?.values.map((value) => value.disabled)).toEqual([false, false]);

    updateValue(5, 52);
    expect(getCombination()?.variationId).toBe(32452);

    const next = packSizeProduct();
    next.variation.id = 32452;
    next.variation.unitCombinationId = 300;
    setAttribute(next, true);
    expect(getValue(5)).toBe(52);
    expect(getCombination()?.variationId).toBe(32452);

    updateValue(5, 51);
    expect(getCombination()?.variationId).toBe(32453);
  });

  it('retains the original unit restriction for unrelated attributes', () => {
    const product = packSizeProduct();
    const map = product.variationAttributeMap;
    if (!map?.attributes[0]) throw new Error('Missing fixture attribute');
    map.attributes[0].name = 'Geschmack';

    const { setAttribute, attributes } = useProductAttributes();
    setAttribute(product, false);
    expect(attributes.value[0]?.values.map((value) => value.disabled)).toEqual([false, true]);
  });
});
