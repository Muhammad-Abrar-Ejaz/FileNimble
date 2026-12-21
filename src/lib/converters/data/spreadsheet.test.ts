import { describe, expect, it } from 'vitest';
import { tableToXlsx, xlsxToTable } from './spreadsheet';
describe('spreadsheet conversion', () => {
  it('round trips CSV through an XLSX workbook', async () => {
    const blob = await tableToXlsx(new File([['name,age','Alice,30'].join(String.fromCharCode(10))], 'data.csv'), 'csv');
    const output = await xlsxToTable(new File([blob], 'data.xlsx'), 'json');
    expect(JSON.parse(output)).toEqual([{name:'Alice',age:'30'}]);
  });
  it('rejects non-tabular JSON', async () => {
    await expect(tableToXlsx(new File(['{"x":1}'], 'data.json'), 'json')).rejects.toThrow('array');
  });
});
