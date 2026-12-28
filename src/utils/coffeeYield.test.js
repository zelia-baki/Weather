import { ageShare, coffeeType, estimateCoffee, spacingValid } from './coffeeYield';

const est = (r, crop = 'Coffee Robusta') => estimateCoffee(r, crop, { year: 2026 });

describe('coffeeYield', () => {
  it('counts the trees from land size and spacing', () => {
    const e = est({ tilled_land_size: 2, row_spacing_m: '4', tree_spacing_m: '2.5' });
    expect(e.trees).toBe(2000);
    expect(e.treesPerHa).toBe(1000);
    expect(e.current).toEqual({ year: 2026, low: 1100, high: 2200, mid: 1650 });
    expect(e.dense).toBe(false);
  });
  it('prefers the recorded number of trees, and ignores the 0 the API stores by default', () => {
    expect(est({ tilled_land_size: 1, number_of_tree: 500 })).toMatchObject({ trees: 500, counted: true, treesPerHa: 500 });
    expect(est({ tilled_land_size: 1, number_of_tree: 0 })).toMatchObject({ trees: 1111, counted: false, spacingKnown: false });
  });
  it('uses the Arabica figures', () => {
    expect(est({ number_of_tree: 1000 }, 'Coffee Arabica').current).toMatchObject({ low: 310, high: 1000 });
  });
  it('follows the age of the trees year by year', () => {
    const e = est({ number_of_tree: 1000, planting_date: '2024-05-01' });
    expect(e.projection.map((y) => [y.year, y.high])).toEqual([[2026, 0], [2027, 385], [2028, 770], [2029, 1100], [2030, 1100]]);
    expect([ageShare(-1), ageShare(30)]).toEqual([0, 1]);
  });
  it('flags a planting much closer than recommended', () => {
    expect(est({ tilled_land_size: 1, row_spacing_m: 1, tree_spacing_m: 1 }).dense).toBe(true);
  });
  it('gives nothing for other crops, unknown coffee or missing size', () => {
    expect(est({ number_of_tree: 10 }, 'Cocoa')).toBeNull();
    expect(coffeeType('Coffee')).toBeNull();
    expect(coffeeType('Coffee Robusta+Arabica')).toBeNull();
    expect(est({ row_spacing_m: 3, tree_spacing_m: 3 })).toBeNull();
  });
  it('checks the spacing range', () => {
    expect(['', 3, '0.5', 0, 300].map(spacingValid)).toEqual([true, true, true, false, false]);
  });
});
