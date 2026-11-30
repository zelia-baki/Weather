import { supplementaryRule, hsOptions, parseGeojson, plotCounts, missingByStep, formFromHistory, EMPTY_FORM } from './ddsRules';

const filled = {
  ...EMPTY_FORM, internalReferenceNumber: 'AGY-1', activityType: 'IMPORT', countryOfActivity: 'NL',
  descriptionOfGoods: 'Coffee', hsHeading: '090111', goodsMeasure: { ...EMPTY_FORM.goodsMeasure, netWeight: '20000' },
  producers: [{ country: 'UG', name: 'Coop' }],
};
const POLY = '{"type":"FeatureCollection","features":[{"type":"Feature","geometry":{"type":"Polygon","coordinates":[]}}]}';

describe('DDS rules', () => {
  it('knows the supplementary unit of each HS code', () => {
    expect(supplementaryRule('090111')).toBe('none');
    expect(supplementaryRule('440311')).toBe('MTQ');
    expect(supplementaryRule('401110')).toBe('NAR');
    expect(supplementaryRule('')).toBeNull();
  });

  it('lists the 6-digit codes accepted by TRACES first', () => {
    const h = { code: '0901', description: 'Coffee', traces_valid: false, subheadings: [{ code: '090111', description: 'Not roasted' }, { code: '090112', traces_valid: false }] };
    expect(hsOptions(h)).toEqual([{ code: '090111', label: 'Not roasted' }]);
  });

  it('reads a GeoJSON and counts plots', () => {
    expect(parseGeojson(POLY)).toMatchObject({ features: 1, error: '' });
    expect(parseGeojson('{oops').error).toMatch(/Invalid JSON/);
    expect(parseGeojson('').error).toBeTruthy();
    const producers = [{ geojson: JSON.parse(POLY) }, { geojson: { features: [{ geometry: { type: 'Point' } }] } }];
    expect(plotCounts(producers)).toEqual({ polygons: 1, points: 1 });
  });

  it('says what is missing at each step', () => {
    const empty = missingByStep(EMPTY_FORM, { hsBase: '', lotProducers: null, mode: 'lot', geojsonText: '' });
    expect(empty[0]).toEqual(['Internal reference', 'Activity type', 'Country of activity']);
    expect(empty[1]).toContain('Net weight (kg)');
    expect(empty[2]).toEqual(['Producer country', 'Plots of the farms (load them)']);
    const ok = missingByStep(filled, { hsBase: '0901', lotProducers: null, mode: 'geojson', geojsonText: POLY });
    expect(ok.flat()).toEqual([]);
    const timber = missingByStep({ ...filled, hsHeading: '440311' }, { hsBase: '4403', mode: 'geojson', geojsonText: POLY });
    expect(timber[1]).toEqual(['Supplementary unit in MTQ']);
  });

  it('reloads a statement of the history, with the farms of its lot', () => {
    const { form, farms } = formFromHistory({
      internal_reference_number: 'AGY-9', activity_type: 'IMPORT', country_of_activity: 'IT', hs_heading: '1806', net_weight: 200,
      producers_json: JSON.stringify([{ country: 'UG', name: 'A', farm_id: 'F1' }, { country: 'UG', name: 'B', farm_id: 'F2' }]),
    });
    expect(form).toMatchObject({ internalReferenceNumber: 'AGY-9', countryOfActivity: 'IT', hsHeading: '1806' });
    expect(form.goodsMeasure.netWeight).toBe(200);
    expect(form.producers[0]).toEqual({ country: 'UG', name: '' });
    expect(farms).toEqual([{ id: 'F1', name: 'A' }, { id: 'F2', name: 'B' }]);
  });
});

import { isDdsId, lookupKind } from './ddsRules';
describe('DDS identifier', () => {
  it('is a 36-character UUID', () => {
    expect(isDdsId('3f2b1c4d-5e6f-4a7b-8c9d-0e1f2a3b4c5d')).toBe(true);
    expect(isDdsId(' 3F2B1C4D-5E6F-4A7B-8C9D-0E1F2A3B4C5D ')).toBe(true);
    expect(isDdsId('test')).toBe(false);
    expect(lookupKind('AGY-2026-014')).toBe('ref');
    expect(lookupKind('3f2b1c4d-5e6f-4a7b-8c9d-0e1f2a3b4c5d')).toBe('dds');
  });
});
